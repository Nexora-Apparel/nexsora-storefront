"use strict";

const { createHash, timingSafeEqual } = require("node:crypto");
const { database, setSecurityHeaders, rejectMethod } = require("../../admin-auth");
const { hasShipmentTrackingNumber } = require("../../fulfilment-validation");
const { deliverOrderNotification } = require("../../email/order-notifications");

const TRANSITIONS = { paid: "processing", processing: "shipped", shipped: "delivered", delivered: null };
const MAX_PAGE_SIZE = 50;

function bearerMatches(req) {
  const configured = process.env.NEXSORA_ASSISTANT_FULFILMENT_TOKEN || "";
  const supplied = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (configured.length < 32 || supplied.length < 32 || supplied.length > 512) return false;
  const expectedDigest = createHash("sha256").update(configured).digest();
  const suppliedDigest = createHash("sha256").update(supplied).digest();
  return timingSafeEqual(expectedDigest, suppliedDigest);
}

function cleanString(body, key, max) {
  if (!Object.prototype.hasOwnProperty.call(body, key)) return null;
  if (typeof body[key] !== "string" || body[key].trim().length > max) {
    throw new Error("invalid_" + key);
  }
  return body[key].trim();
}

function validOrderId(value) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value || ""));
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "PATCH"].includes(req.method)) return rejectMethod(res, ["GET", "PATCH"]);
  if (!bearerMatches(req)) return res.status(401).json({ ok: false, error: "assistant_authorization_required" });

  try {
    const sql = database();

    if (req.method === "GET") {
      const status = String(req.query?.status || "paid").trim();
      if (!["paid", "processing", "shipped", "delivered"].includes(status)) {
        return res.status(400).json({ ok: false, error: "invalid_order_status" });
      }
      const rows = await sql`
        SELECT o.id, o.order_number, o.created_at, o.updated_at, o.status,
          o.total_usd_cents, o.currency, o.customer_name, o.customer_email,
          o.customer_phone, o.shipping_address, o.payment_verified_at,
          o.fulfillment_carrier, o.tracking_number, o.tracking_url,
          o.fulfillment_notes, o.shipped_at, o.delivered_at,
          COALESCE(json_agg(json_build_object(
            'name', oi.product_name_snapshot,
            'quantity', oi.quantity,
            'variantLabel', oi.variant_label_snapshot,
            'variantSku', oi.variant_sku_snapshot
          ) ORDER BY oi.id) FILTER (WHERE oi.id IS NOT NULL), '[]'::json) AS items
        FROM orders o
        LEFT JOIN order_items oi ON oi.order_id = o.id
        WHERE o.payment_verified_at IS NOT NULL AND o.status::text = ${status}
        GROUP BY o.id
        ORDER BY o.created_at ASC
        LIMIT ${MAX_PAGE_SIZE}
      `;
      return res.status(200).json({ ok: true, orders: rows });
    }

    const body = req.body || {};
    const id = String(body.id || "").trim();
    const orderNumber = String(body.orderNumber || "").trim().slice(0, 80);
    if (!validOrderId(id) && !/^NX-[A-Z0-9-]{6,70}$/i.test(orderNumber)) {
      return res.status(400).json({ ok: false, error: "valid_order_id_or_order_number_required" });
    }
    const expectedStatus = String(body.expectedStatus || "").trim();
    if (!["paid", "processing", "shipped", "delivered"].includes(expectedStatus)) {
      return res.status(400).json({ ok: false, error: "expected_status_required" });
    }

    let supplierRef, carrier, tracking, trackingUrl, notes;
    try {
      supplierRef = cleanString(body, "supplierOrderReference", 160);
      carrier = cleanString(body, "fulfillmentCarrier", 100);
      tracking = cleanString(body, "trackingNumber", 160);
      trackingUrl = cleanString(body, "trackingUrl", 1000);
      notes = cleanString(body, "fulfillmentNotes", 2000);
    } catch (error) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    if (trackingUrl && !/^https:\/\//i.test(trackingUrl)) {
      return res.status(400).json({ ok: false, error: "tracking_url_must_be_https" });
    }

    const nextStatus = Object.prototype.hasOwnProperty.call(body, "status")
      ? String(body.status || "").trim()
      : "";
    if (nextStatus && (TRANSITIONS[expectedStatus] !== nextStatus)) {
      return res.status(409).json({ ok: false, error: "invalid_fulfilment_transition", currentStatus: expectedStatus });
    }

    const lookup = await sql`
      SELECT id, order_number, status::text AS status, payment_verified_at, tracking_number
      FROM orders
      WHERE payment_verified_at IS NOT NULL
        AND ((${validOrderId(id)} AND id = ${validOrderId(id) ? id : null}::uuid)
          OR (${!validOrderId(id)} AND order_number = ${orderNumber}))
      LIMIT 1
    `;
    if (!lookup.length) return res.status(404).json({ ok: false, error: "verified_order_not_found" });
    const current = lookup[0];
    if (current.status !== expectedStatus) {
      return res.status(409).json({ ok: false, error: "order_status_changed", currentStatus: current.status });
    }
    if (nextStatus === "shipped" && !hasShipmentTrackingNumber(current.tracking_number, tracking)) {
      return res.status(409).json({ ok: false, error: "tracking_number_required_before_shipment" });
    }
    if (![supplierRef, carrier, tracking, trackingUrl, notes, nextStatus].some(value => value !== null && value !== "")) {
      return res.status(400).json({ ok: false, error: "no_order_changes" });
    }

    const rows = await sql`
      WITH updated AS (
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
        WHERE id = ${current.id} AND payment_verified_at IS NOT NULL
          AND status::text = ${expectedStatus}
        RETURNING id, order_number, status, supplier_order_reference,
          fulfillment_carrier, tracking_number, tracking_url, fulfillment_notes,
          shipped_at, delivered_at, updated_at
      ), audited AS (
        INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
        SELECT NULL, 'assistant_fulfilment_updated', 'order', id,
          ${JSON.stringify({
            actor: "nexsora_assistant",
            status: nextStatus || null,
            supplierReferenceChanged: supplierRef !== null,
            trackingChanged: carrier !== null || tracking !== null || trackingUrl !== null
          })}::jsonb
        FROM updated
        RETURNING entity_id
      )
      SELECT updated.* FROM updated
      INNER JOIN audited ON audited.entity_id = updated.id
    `;
    if (!rows.length) return res.status(409).json({ ok: false, error: "order_update_conflict" });

    const shipmentDetailsChanged = carrier !== null || tracking !== null || trackingUrl !== null;
    if (nextStatus === "shipped" || (current.status === "shipped" && shipmentDetailsChanged) || nextStatus === "delivered") {
      const event = nextStatus === "delivered" ? "delivery_confirmed" : "shipment_dispatched";
      try { await deliverOrderNotification({ sql, orderId: current.id, event }); }
      catch (error) {
        console.error("[assistant/fulfilment] notification failed", {
          orderNumber: current.order_number,
          message: String(error?.message || "notification_failed").slice(0, 180)
        });
      }
    }
    return res.status(200).json({ ok: true, order: rows[0] });
  } catch (error) {
    console.error("[assistant/fulfilment] request failed", {
      method: req.method,
      name: error?.name || "Error",
      message: String(error?.message || "unknown_error").slice(0, 240)
    });
    if (String(error?.message || "").startsWith("invalid_")) {
      return res.status(400).json({ ok: false, error: error.message });
    }
    return res.status(503).json({ ok: false, error: "assistant_fulfilment_unavailable" });
  }
};
