"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
const { destinationCode, hasFreshInventoryTimestamp, isRecipientAddressComplete, supportsCurrentFreightQuantity } = require("../../../cj/order-draft-validation");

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
        SELECT id, order_id, order_number, destination_country, status, draft_payload, created_at, updated_at
        FROM cj_supplier_order_drafts
        ORDER BY created_at DESC
        LIMIT 100
      `;
      return res.status(200).json({ ok: true, drafts: rows });
    }

    const orderId = text(req.body?.orderId, 36);
    if (!UUID.test(orderId)) return res.status(400).json({ ok: false, error: "invalid_order_id" });

    const existing = await sql`
      SELECT id, order_id, order_number, destination_country, status, draft_payload, created_at
      FROM cj_supplier_order_drafts WHERE order_id = ${orderId} LIMIT 1
    `;
    if (existing.length) return res.status(200).json({ ok: true, duplicate: true, draft: existing[0] });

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
    if (!order.payment_verified_at || !order.successful_payment_attempt || !["paid", "processing"].includes(order.status)) {
      return res.status(409).json({ ok: false, error: "order_payment_not_fully_verified" });
    }
    const destination = destinationCode(order.shipping_address);
    if (!destination) return res.status(409).json({ ok: false, error: "destination_country_missing_or_invalid" });
    if (!isRecipientAddressComplete(order)) return res.status(409).json({ ok: false, error: "recipient_shipping_address_incomplete" });
    if (destination === "NG") return res.status(409).json({ ok: false, error: "nigeria_orders_are_owner_fulfilled" });

    const items = await sql`
      SELECT oi.id AS order_item_id, oi.product_id, oi.product_name_snapshot,
        oi.product_variant_id_snapshot, oi.variant_label_snapshot, oi.variant_sku_snapshot, oi.quantity,
        psm.id AS mapping_id, psm.supplier_product_id, psm.supplier_variant_id,
        psm.supplier_variant_sku, psm.supplier_cost_usd_cents,
        psm.supplier_cj_stock_quantity, psm.supplier_factory_stock_quantity,
        psm.supplier_inventory_checked_at, psm.mapping_status,
        quote.id AS quote_id, quote.logistics_name, quote.shipping_cost_usd_cents,
        quote.estimated_delivery_min_days, quote.estimated_delivery_max_days,
        quote.expires_at AS quote_expires_at, quote.quoted_at
      FROM order_items oi
      LEFT JOIN product_supplier_mappings psm
        ON psm.product_id = oi.product_id
        AND psm.supplier_code = 'cj'
        AND psm.store_variant_id IS NOT DISTINCT FROM oi.product_variant_id_snapshot
        AND psm.mapping_status = 'verified'
      LEFT JOIN LATERAL (
        SELECT q.* FROM cj_shipping_quotes q
        WHERE q.product_mapping_id = psm.id
          AND q.destination_country = ${destination}
          AND q.expires_at > now()
        ORDER BY q.quoted_at DESC LIMIT 1
      ) quote ON true
      WHERE oi.order_id = ${orderId}
      ORDER BY oi.id
    `;
    if (!items.length) return res.status(409).json({ ok: false, error: "order_has_no_items" });

    if (items.length > 1) return res.status(409).json({ ok: false, error: "multi_item_consolidated_freight_quote_required" });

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
      if (!item.quote_id) {
        return res.status(409).json({ ok: false, error: "fresh_destination_freight_quote_required", orderItemId: item.order_item_id });
      }
      // Current CJ freight snapshots are quoted for one unit. Do not extrapolate freight for multi-unit lines.
      if (!supportsCurrentFreightQuantity(item.quantity)) {
        return res.status(409).json({ ok: false, error: "quantity_specific_freight_quote_required", orderItemId: item.order_item_id });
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
        freight: {
          quoteId: item.quote_id,
          carrier: item.logistics_name,
          costUsdCents: Number(item.shipping_cost_usd_cents),
          estimatedMinDays: Number(item.estimated_delivery_min_days),
          estimatedMaxDays: Number(item.estimated_delivery_max_days),
          quotedAt: item.quoted_at,
          expiresAt: item.quote_expires_at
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
      supplierFreightTotalUsdCents: lineDrafts.reduce((sum, line) => sum + line.freight.costUsdCents, 0),
      preparedAt: new Date().toISOString(),
      instructions: "OWNER REVIEW ONLY. No CJ order has been created and no supplier balance or payment has been used."
    };
    const inserted = await sql`
      INSERT INTO cj_supplier_order_drafts (
        order_id, order_number, destination_country, draft_payload, created_by_admin_id
      ) VALUES (
        ${orderId}, ${order.order_number}, ${destination},
        ${JSON.stringify(payload)}::jsonb, ${admin.id}
      )
      ON CONFLICT (order_id) DO NOTHING
      RETURNING id, order_id, order_number, destination_country, status, draft_payload, created_at
    `;
    const draft = inserted[0] || (await sql`
      SELECT id, order_id, order_number, destination_country, status, draft_payload, created_at
      FROM cj_supplier_order_drafts WHERE order_id = ${orderId} LIMIT 1
    `)[0];
    await audit(sql, admin.id, "cj_supplier_order_draft_prepared", orderId, {
      draft_id: draft.id,
      destination_country: destination,
      line_count: lineDrafts.length,
      supplier_order_created: false,
      payment_made: false
    });
    return res.status(201).json({ ok: true, duplicate: !inserted.length, draft });
  } catch (error) {
    const reason = String(error?.message || "");
    if (reason.includes("cj_supplier_order_drafts")) {
      return res.status(503).json({ ok: false, error: "cj_order_draft_schema_not_applied" });
    }
    return res.status(503).json({ ok: false, error: "cj_order_draft_unavailable" });
  }
};
