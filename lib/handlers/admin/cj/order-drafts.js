"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const { destinationCode, hasFreshInventoryTimestamp, isRecipientAddressComplete } = require("../../../cj/order-draft-validation");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const INVENTORY_MAX_AGE_HOURS = 6;


module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "POST"].includes(req.method)) return rejectMethod(res, ["GET", "POST"]);
  try {
    const admin = await requireAdmin(req, res, req.method === "POST");
    if (!admin) return;
    const sql = database();

    if (req.method === "GET") {
      const rows = await sql`
        SELECT id, order_id, order_number, destination_country, status, draft_payload, created_at, updated_at,
          cj_order_id, cj_order_status, cj_shipments_id, cj_pay_id, cj_payable_amount_usd,
          cj_payment_expires_at, cj_error_code, cj_error_message, cj_tracking_number
        FROM cj_supplier_order_drafts
        ORDER BY created_at DESC
        LIMIT 100
      `;
      return res.status(200).json({ ok: true, drafts: rows });
    }

    const orderId = text(req.body?.orderId, 36);
    if (!UUID.test(orderId)) return res.status(400).json({ ok: false, error: "invalid_order_id" });

    const orders = await sql`
      SELECT o.id, o.order_number, o.status::text AS status, o.payment_verified_at,
        o.shipping_address, o.customer_name, o.customer_phone,
        EXISTS (
          SELECT 1 FROM payment_attempts pa
          WHERE pa.order_id = o.id AND pa.status = 'successful' AND pa.verified_at IS NOT NULL
        ) AND NOT EXISTS (
          SELECT 1 FROM payment_attempts pa
          WHERE pa.order_id = o.id AND pa.status IN ('refunded','disputed')
        ) AS successful_payment_attempt
      FROM orders o WHERE o.id = ${orderId} LIMIT 1
    `;
    if (!orders.length) return res.status(404).json({ ok: false, error: "order_not_found" });
    const order = orders[0];
    if (!order.payment_verified_at || !order.successful_payment_attempt || order.status !== "paid") {
      return res.status(409).json({ ok: false, error: "order_payment_not_fully_verified" });
    }
    const destination = destinationCode(order.shipping_address);
    if (!destination) return res.status(409).json({ ok: false, error: "destination_country_missing_or_invalid" });
    if (!isRecipientAddressComplete(order)) return res.status(409).json({ ok: false, error: "recipient_shipping_address_incomplete" });
    if (destination === "NG") return res.status(409).json({ ok: false, error: "nigeria_orders_are_owner_fulfilled" });

    const existing = await sql`
      SELECT id, order_id, order_number, destination_country, status, draft_payload, created_at
      FROM cj_supplier_order_drafts WHERE order_id = ${orderId} LIMIT 1
    `;
    if (existing.length) return res.status(200).json({ ok: true, duplicate: true, draft: existing[0] });


    const items = await sql`
      SELECT oi.id AS order_item_id, oi.product_id, oi.product_name_snapshot,
        oi.product_variant_id_snapshot, oi.variant_label_snapshot, oi.variant_sku_snapshot, oi.quantity,
        psm.id AS mapping_id, psm.supplier_product_id, psm.supplier_variant_id,
        psm.supplier_variant_sku, psm.supplier_cost_usd_cents, psm.warehouse_country,
        psm.supplier_cj_stock_quantity, psm.supplier_factory_stock_quantity,
        psm.supplier_inventory_checked_at, psm.mapping_status
      FROM order_items oi
      LEFT JOIN product_supplier_mappings psm
        ON psm.product_id = oi.product_id
        AND psm.supplier_code = 'cj'
        AND psm.store_variant_id IS NOT DISTINCT FROM oi.product_variant_id_snapshot
      WHERE oi.order_id = ${orderId}
      ORDER BY oi.id
    `;
    if (!items.length) return res.status(409).json({ ok: false, error: "order_has_no_items" });

    const freightRows = await sql`
      SELECT id, origin_country, destination_country, logistics_name, shipping_cost_usd_cents,
        estimated_delivery_min_days, estimated_delivery_max_days, shipment_weight_grams,
        shipment_volume_cm3, supplier_goods_total_usd_cents, line_items, quoted_at, expires_at
      FROM cj_order_freight_quotes
      WHERE order_id = ${orderId} AND destination_country = ${destination}
        AND expires_at > now()
      ORDER BY (quote_roles @> ARRAY['recommended']::text[]) DESC, quoted_at DESC LIMIT 1
    `;
    if (!freightRows.length) return res.status(409).json({ ok: false, error: "fresh_order_freight_quote_required" });
    const orderFreight = freightRows[0];
    const quoteLines = Array.isArray(orderFreight.line_items) ? orderFreight.line_items : [];
    const currentOrigins = [...new Set(items.map(item => String(item.warehouse_country || "CN").toUpperCase()))];
    const currentGoodsTotal = items.reduce((sum, item) => sum + Number(item.supplier_cost_usd_cents || 0) * Number(item.quantity || 0), 0);
    if (currentOrigins.length !== 1 || String(orderFreight.origin_country).trim().toUpperCase() !== currentOrigins[0] ||
        Number(orderFreight.supplier_goods_total_usd_cents) !== currentGoodsTotal) {
      return res.status(409).json({ ok: false, error: "order_changed_since_freight_quote" });
    }
    if (quoteLines.length !== items.length || items.some(item => {
      const quoted = quoteLines.find(line => String(line.orderItemId) === String(item.order_item_id));
      return !quoted || String(quoted.mappingId) !== String(item.mapping_id) ||
        String(quoted.originCountry || "CN") !== String(item.warehouse_country || "CN") ||
        String(quoted.supplierProductId) !== String(item.supplier_product_id) ||
        String(quoted.supplierVariantId) !== String(item.supplier_variant_id) ||
        Number(quoted.quantity) !== Number(item.quantity) ||
        Number(quoted.supplierUnitCostUsdCents) !== Number(item.supplier_cost_usd_cents);
    })) {
      return res.status(409).json({ ok: false, error: "order_changed_since_freight_quote" });
    }

    const lineDrafts = [];
    for (const item of items) {
      if (!item.mapping_id || item.mapping_status !== "verified") {
        return res.status(409).json({ ok: false, error: "exact_cj_variant_mapping_not_owner_approved", orderItemId: item.order_item_id });
      }
      if (item.supplier_cost_usd_cents == null) {
        return res.status(409).json({ ok: false, error: "supplier_cost_missing", orderItemId: item.order_item_id });
      }
      if (!hasFreshInventoryTimestamp(item.supplier_inventory_checked_at, Date.now(), INVENTORY_MAX_AGE_HOURS)) {
        return res.status(409).json({ ok: false, error: "supplier_inventory_refresh_required", orderItemId: item.order_item_id });
      }
      const available = Number(item.supplier_cj_stock_quantity || 0) + Number(item.supplier_factory_stock_quantity || 0);
      if (available < Number(item.quantity)) {
        return res.status(409).json({ ok: false, error: "supplier_reported_stock_insufficient", orderItemId: item.order_item_id });
      }
      lineDrafts.push({
        orderItemId: item.order_item_id,
        productName: item.product_name_snapshot,
        variantLabel: item.variant_label_snapshot,
        variantSku: item.variant_sku_snapshot,
        quantity: Number(item.quantity),
        supplierProductId: item.supplier_product_id,
        supplierVariantId: item.supplier_variant_id,
        supplierVariantSku: item.supplier_variant_sku,
        supplierUnitCostUsdCents: Number(item.supplier_cost_usd_cents),
        supplierInventory: {
          cjWarehouse: Number(item.supplier_cj_stock_quantity || 0),
          factory: Number(item.supplier_factory_stock_quantity || 0),
          checkedAt: item.supplier_inventory_checked_at
        },
        sourcingNote: Number(item.supplier_cj_stock_quantity || 0) > 0
          ? "CJ warehouse stock reported; reconfirm exact variant before purchase."
          : "Factory sourcing only; supplier-reported availability is not a confirmed purchase or dispatch. Customer delivery estimate: 1–14 days."
      });
    }

    const payload = {
      orderNumber: order.order_number,
      destinationCountry: destination,
      recipient: {
        name: order.customer_name || "",
        phone: order.customer_phone || "",
        address: order.shipping_address || {}
      },
      currency: "USD",
      lines: lineDrafts,
      supplierGoodsTotalUsdCents: lineDrafts.reduce((sum, line) => sum + line.supplierUnitCostUsdCents * line.quantity, 0),
      freight: {
        quoteId: orderFreight.id,
        carrier: orderFreight.logistics_name,
        costUsdCents: Number(orderFreight.shipping_cost_usd_cents),
        estimatedMinDays: Number(orderFreight.estimated_delivery_min_days),
        estimatedMaxDays: Number(orderFreight.estimated_delivery_max_days),
        weightGrams: Number(orderFreight.shipment_weight_grams),
        volumeCm3: Number(orderFreight.shipment_volume_cm3),
        quotedAt: orderFreight.quoted_at,
        expiresAt: orderFreight.expires_at
      },
      supplierFreightTotalUsdCents: Number(orderFreight.shipping_cost_usd_cents),
      preparedAt: new Date().toISOString(),
      instructions: "OWNER REVIEW ONLY. No CJ order has been created and no supplier balance or payment has been used."
    };
    // Draft creation and its audit record are atomic. Recheck paid status and
    // freight-quote expiry in the INSERT statement so a stale quote or changed
    // payment state cannot slip through after the earlier validation reads.
    const inserted = await sql`
      WITH created AS (
        INSERT INTO cj_supplier_order_drafts (
          order_id, order_number, destination_country, draft_payload, created_by_admin_id
        )
        SELECT ${orderId}, ${order.order_number}, ${destination},
          ${JSON.stringify(payload)}::jsonb, ${admin.id}
        WHERE EXISTS (
          SELECT 1 FROM orders o
          WHERE o.id = ${orderId} AND o.status = 'paid'
            AND o.payment_verified_at IS NOT NULL
            AND EXISTS (
              SELECT 1 FROM payment_attempts pa
              WHERE pa.order_id = o.id AND pa.status = 'successful' AND pa.verified_at IS NOT NULL
            )
            AND NOT EXISTS (
              SELECT 1 FROM payment_attempts pa
              WHERE pa.order_id = o.id AND pa.status IN ('refunded', 'disputed')
            )
        )
        AND EXISTS (
          SELECT 1 FROM cj_order_freight_quotes q
          WHERE q.id = ${orderFreight.id}
            AND q.order_id = ${orderId}
            AND q.destination_country = ${destination}
            AND q.expires_at > now()
        )
        ON CONFLICT (order_id) DO NOTHING
        RETURNING id, order_id, order_number, destination_country, status, draft_payload, created_at
      ),
      logged AS (
        INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
        SELECT ${admin.id}, 'cj_supplier_order_draft_prepared', 'order', ${orderId},
          jsonb_build_object(
            'draft_id', created.id,
            'destination_country', ${destination},
            'line_count', ${lineDrafts.length},
            'supplier_order_created', false,
            'payment_made', false
          )
        FROM created
        RETURNING entity_id
      )
      SELECT created.*
      FROM created
      INNER JOIN logged ON logged.entity_id = ${orderId}
    `;
    if (inserted.length) return res.status(201).json({ ok: true, duplicate: false, draft: inserted[0] });

    const existingDraft = await sql`
      SELECT id, order_id, order_number, destination_country, status, draft_payload, created_at
      FROM cj_supplier_order_drafts WHERE order_id = ${orderId} LIMIT 1
    `;
    if (existingDraft.length) return res.status(200).json({ ok: true, duplicate: true, draft: existingDraft[0] });
    return res.status(409).json({ ok: false, error: "order_or_freight_eligibility_changed" });
  } catch (error) {
    const reason = String(error?.message || "");
    if (reason.includes("cj_supplier_order_drafts") || reason.includes("cj_order_freight_quotes")) {
      return res.status(503).json({ ok: false, error: "cj_order_draft_schema_not_applied" });
    }
    return res.status(503).json({ ok: false, error: "cj_order_draft_unavailable" });
  }
};
