"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const refreshOrderFreight = require("./order-freight-refresh");
const { submitPaidOrderToCJ } = require("../../../cj/order-submission");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function captureResponse() {
  return {
    statusCode: 200,
    body: null,
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    end(body) { this.body = body || null; return this; }
  };
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    const orderId = text(req.body?.orderId, 36);
    if (!UUID.test(orderId)) return res.status(400).json({ ok: false, error: "invalid_order_id" });

    const sql = database();
    // Always calculate and persist a fresh consolidated quote for this exact order
    // before supplier submission. The existing handler repeats the same admin,
    // payment, mapping, inventory and destination checks used by the Manager.
    const freightResponse = captureResponse();
    await refreshOrderFreight(req, freightResponse);
    if (freightResponse.statusCode < 200 || freightResponse.statusCode >= 300 || !freightResponse.body?.ok) {
      return res.status(freightResponse.statusCode || 502).json({
        ok: false,
        stage: "freight_refresh",
        ...(freightResponse.body || { error: "cj_order_freight_refresh_failed" })
      });
    }

    const result = await submitPaidOrderToCJ({ sql, orderId });
    await sql`
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      VALUES (${admin.id}, 'cj_supplier_order_retry_completed', 'order', ${orderId},
        ${JSON.stringify({
          status: result.status || (result.skipped ? "skipped" : result.created ? "awaiting_manual_payment" : "unknown"),
          duplicate: Boolean(result.duplicate),
          cjOrderCreated: Boolean(result.created),
          supplierPaymentMade: false,
          freightQuoteCount: freightResponse.body.quotes?.length || 0
        })}::jsonb)
    `;
    return res.status(200).json({
      ok: true,
      orderId,
      freight: {
        quoteCount: freightResponse.body.quotes?.length || 0,
        destinationCountry: freightResponse.body.destinationCountry,
        originCountry: freightResponse.body.originCountry
      },
      submission: result,
      supplierPaymentMade: false
    });
  } catch (error) {
    const reason = String(error?.message || "cj_supplier_submission_failed").replace(/[\\r\\n\\t]/g, " ").slice(0, 120);
    return res.status(502).json({ ok: false, stage: "cj_supplier_submission", error: reason });
  }
};
