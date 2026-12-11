const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../admin-products");

const FULFILMENT_STATES = new Set(["processing", "shipped", "delivered"]);
const TRANSITIONS = { paid: "processing", processing: "shipped", shipped: "delivered", delivered: null };

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "PATCH"].includes(req.method)) return rejectMethod(res, ["GET", "PATCH"]);
  try {
    const admin = await requireAdmin(req, res, req.method === "PATCH");
    if (!admin) return;
    const sql = database();

    if (req.method === "GET") {
      const status = text(req.query?.status, 20);
      const q = text(req.query?.q, 100);
      if (status && !["paid", ...FULFILMENT_STATES].includes(status)) {
        return res.status(400).json({ ok: false, error: "invalid_order_status" });
      }
      const rows = await sql`
        SELECT o.id, o.order_number, o.created_at, o.updated_at, o.status,
          o.currency, o.subtotal_usd_cents, o.shipping_usd_cents, o.tax_usd_cents,
          o.total_usd_cents, o.customer_email, o.customer_name, o.customer_phone, o.shipping_address,
          o.payment_verified_at, o.payment_currency, o.payment_total_minor,
          o.supplier_order_reference, o.fulfillment_carrier,
          o.tracking_number, o.tracking_url, o.fulfillment_notes, o.shipped_at, o.delivered_at,
          (
            SELECT json_build_object(
              'provider', pa.provider,
              'currency', pa.currency,
              'amountMinor', pa.amount_minor,
              'status', pa.status,
              'reference', pa.provider_reference,
              'transactionId', pa.provider_transaction_id,
              'verifiedAt', pa.verified_at
            )
            FROM payment_attempts pa
            WHERE pa.order_id = o.id
            ORDER BY pa.created_at DESC
            LIMIT 1
          ) AS payment,
          COALESCE(json_agg(json_build_object(
            'name', oi.product_name_snapshot, 'slug', oi.product_slug_snapshot,
            'quantity', oi.quantity, 'unitPriceUsdCents', oi.unit_price_usd_cents,
            'lineTotalUsdCents', oi.line_total_usd_cents, 'variantLabel', oi.variant_label_snapshot, 'variantSku', oi.variant_sku_snapshot
          ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
        FROM orders o
        LEFT JOIN order_items oi ON oi.order_id = o.id
        WHERE o.payment_verified_at IS NOT NULL
          AND o.status::text IN ('paid', 'processing', 'shipped', 'delivered')
          AND (${status} = '' OR o.status::text = ${status})
          AND (${q} = '' OR o.order_number ILIKE ${'%' + q + '%'}
            OR o.customer_email ILIKE ${'%' + q + '%'}
            OR COALESCE(o.customer_name, '') ILIKE ${'%' + q + '%'})
        GROUP BY o.id
        ORDER BY CASE o.status WHEN 'paid' THEN 0 WHEN 'processing' THEN 1 WHEN 'shipped' THEN 2 ELSE 3 END,
          o.created_at DESC
        LIMIT 200
      `;
      return res.status(200).json({ ok: true, orders: rows });
    }

    const id = text(req.body?.id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: "invalid_order_id" });
    const currentRows = await sql`
      SELECT id, status::text AS status, payment_verified_at
      FROM orders WHERE id = ${id} LIMIT 1
    `;
    if (!currentRows.length) return res.status(404).json({ ok: false, error: "order_not_found" });
    const current = currentRows[0];
    if (!current.payment_verified_at) return res.status(409).json({ ok: false, error: "payment_not_verified" });

    const body = req.body || {};
    const has = key => Object.prototype.hasOwnProperty.call(body, key);
    const clean = (key, max) => {
      if (!has(key)) return null;
      if (typeof body[key] !== "string" || body[key].trim().length > max) throw new Error("invalid_" + key);
      return body[key].trim();
    };
    let supplierRef, carrier, tracking, trackingUrl, notes;
    try {
      supplierRef = clean("supplierOrderReference", 160);
      carrier = clean("fulfillmentCarrier", 100);
      tracking = clean("trackingNumber", 160);
      trackingUrl = clean("trackingUrl", 1000);
      notes = clean("fulfillmentNotes", 2000);
    } catch (error) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    if (trackingUrl && !/^https:\/\//i.test(trackingUrl)) {
      return res.status(400).json({ ok: false, error: "tracking_url_must_be_https" });
    }

    const nextStatus = has("status") ? text(body.status, 20) : "";
    if (nextStatus) {
      if (!FULFILMENT_STATES.has(nextStatus) || TRANSITIONS[current.status] !== nextStatus) {
        return res.status(409).json({ ok: false, error: "invalid_fulfilment_transition", currentStatus: current.status });
      }
    }
    if (![supplierRef, carrier, tracking, trackingUrl, notes, nextStatus].some(value => value !== null && value !== "")) {
      return res.status(400).json({ ok: false, error: "no_order_changes" });
    }

    const rows = await sql`
      UPDATE orders SET
        status = CASE WHEN ${nextStatus || null} IS NULL THEN status ELSE ${nextStatus || null}::order_status END,
        supplier_order_reference = CASE WHEN ${supplierRef !== null} THEN NULLIF(${supplierRef || ""}, '') ELSE supplier_order_reference END,
        fulfillment_carrier = CASE WHEN ${carrier !== null} THEN NULLIF(${carrier || ""}, '') ELSE fulfillment_carrier END,
        tracking_number = CASE WHEN ${tracking !== null} THEN NULLIF(${tracking || ""}, '') ELSE tracking_number END,
        tracking_url = CASE WHEN ${trackingUrl !== null} THEN NULLIF(${trackingUrl || ""}, '') ELSE tracking_url END,
        fulfillment_notes = CASE WHEN ${notes !== null} THEN NULLIF(${notes || ""}, '') ELSE fulfillment_notes END,
        shipped_at = CASE WHEN ${nextStatus} = 'shipped' THEN now() ELSE shipped_at END,
        delivered_at = CASE WHEN ${nextStatus} = 'delivered' THEN now() ELSE delivered_at END,
        updated_at = now()
      WHERE id = ${id} AND payment_verified_at IS NOT NULL
      RETURNING id, order_number, status, supplier_order_reference,
        fulfillment_carrier, tracking_number, tracking_url, fulfillment_notes,
        shipped_at, delivered_at, updated_at
    `;
    if (!rows.length) return res.status(409).json({ ok: false, error: "order_update_conflict" });
    await sql`
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      VALUES (${admin.id}, 'manual_fulfilment_updated', 'order', ${id},
        ${JSON.stringify({ status: nextStatus || null, supplierReferenceChanged: supplierRef !== null, trackingChanged: carrier !== null || tracking !== null || trackingUrl !== null })}::jsonb)
    `;
    return res.status(200).json({ ok: true, order: rows[0] });
  } catch (error) {
    if (String(error?.message || "").startsWith("invalid_")) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    return res.status(503).json({ ok: false, error: "orders_unavailable" });
  }
};
