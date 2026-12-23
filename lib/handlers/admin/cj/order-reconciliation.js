"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const { inspectCJOrder } = require("../../../cj/order-reconciliation");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;
    const draftId = text(req.query?.draftId, 36);
    if (!UUID.test(draftId)) return res.status(400).json({ ok: false, error: "invalid_draft_id" });
    const sql = database();
    const rows = await sql`
      SELECT id, order_id, order_number, status, cj_order_id, cj_order_status,
        cj_shipments_id, cj_pay_id, cj_payable_amount_usd, cj_payment_expires_at,
        cj_error_code, cj_error_message, cj_tracking_number, updated_at
      FROM cj_supplier_order_drafts
      WHERE id = ${draftId}
      LIMIT 1
    `;
    if (!rows.length) return res.status(404).json({ ok: false, error: "cj_supplier_order_draft_not_found" });
    const draft = rows[0];
    const remote = await inspectCJOrder({ draft });
    return res.status(200).json({
      ok: true,
      readOnly: true,
      automaticRetryAllowed: false,
      draft: {
        id: draft.id,
        orderId: draft.order_id,
        orderNumber: draft.order_number,
        localStatus: draft.status,
        localCJOrderId: draft.cj_order_id,
        localCJOrderStatus: draft.cj_order_status,
        localShipmentId: draft.cj_shipments_id,
        localPaymentId: draft.cj_pay_id,
        localPayableAmountUsd: draft.cj_payable_amount_usd,
        localPaymentExpiresAt: draft.cj_payment_expires_at,
        lastErrorCode: draft.cj_error_code,
        lastErrorMessage: draft.cj_error_message,
        trackingNumber: draft.cj_tracking_number,
        updatedAt: draft.updated_at
      },
      cj: remote,
      guidance: remote.state === "created_not_in_cart"
        ? "CJ confirms an order exists in CREATED state. Do not recreate it; cart progression requires a separately guarded operator action."
        : remote.state === "in_cart_not_confirmed"
          ? "CJ confirms the order is in cart. Do not add it again; inspect cart confirmation state before any next action."
          : remote.state === "awaiting_manual_payment"
            ? "CJ confirms the order is unpaid. Owner must complete payment manually in CJ."
            : remote.state === "not_found_or_not_owned"
              ? "CJ could not find this order under the current account or identifier. Keep the local draft blocked until an operator verifies the account and original request history; this endpoint never retries order creation."
              : "CJ state is not conclusive. Keep the order blocked and do not replay any supplier-order mutation."
    });
  } catch (error) {
    console.error("cj_order_reconciliation_failed", {
      reason: String(error?.message || "cj_reconciliation_failed").replace(/[\r\n\t]/g, " ").slice(0, 120)
    });
    return res.status(502).json({ ok: false, error: "cj_order_reconciliation_unavailable" });
  }
};
