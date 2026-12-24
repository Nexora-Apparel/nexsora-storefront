"use strict";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createCjManualSubmitHandler(dependencies = {}) {
  const {
    setSecurityHeaders = () => {},
    rejectMethod = (res, allowed) => {
      res.setHeader("Allow", allowed.join(", "));
      return res.status(405).json({ ok: false, error: "method_not_allowed" });
    },
    requireAdmin,
    database,
    submitPaidOrderToCJ,
    text = (value, max) => String(value ?? "").trim().slice(0, max),
    env = process.env
  } = dependencies;

  if (typeof requireAdmin !== "function" || typeof database !== "function" ||
      typeof submitPaidOrderToCJ !== "function") {
    throw new TypeError("CJ manual submission dependencies are incomplete");
  }

  return async function handleCjManualSubmit(req, res) {
    setSecurityHeaders(res);
    if (req.method !== "POST") return rejectMethod(res, ["POST"]);

    try {
      const admin = await requireAdmin(req, res, true);
      if (!admin) return;
      if (admin.role !== "owner") {
        return res.status(403).json({ ok: false, error: "owner_role_required" });
      }

      const orderId = text(req.body?.orderId, 36);
      if (!UUID.test(orderId)) {
        return res.status(400).json({ ok: false, error: "invalid_order_id" });
      }
      if (env.NEXSORA_ORDER_CREATION_READY !== "true") {
        return res.status(409).json({ ok: false, error: "supplier_order_creation_gate_closed" });
      }
      if (!String(env.CJ_ORDER_API_KEY || "").trim()) {
        return res.status(503).json({ ok: false, error: "cj_order_api_key_missing" });
      }

      const sql = database();
      const drafts = await sql.query(
        "SELECT id, status FROM cj_supplier_order_drafts WHERE order_id = $1 LIMIT 1",
        [orderId]
      );
      if (!drafts.rows?.length) {
        return res.status(409).json({ ok: false, error: "cj_owner_review_draft_required" });
      }

      await sql.query(
        "INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata) " +
        "VALUES ($1, 'cj_manual_submission_requested', 'order', $2, " +
        "jsonb_build_object('draft_id', $3, 'draft_status', $4, 'submission_mode', 'owner_manual', 'payment_action', 'none'))",
        [admin.id, orderId, drafts.rows[0].id, drafts.rows[0].status]
      );

      const result = await submitPaidOrderToCJ({ sql, orderId });
      if (result?.skipped) {
        return res.status(409).json({ ok: false, error: result.reason || "cj_manual_submission_skipped" });
      }
      return res.status(200).json({
        ok: true,
        ...result,
        paymentRequired: true,
        paymentCharged: false,
        message: "CJ order prepared unpaid. Complete payment manually in My CJ."
      });
    } catch (error) {
      const reason = String(error?.message || "");
      const safeErrors = new Set([
        "cj_order_api_key_missing",
        "cj_customer_payment_not_verified",
        "cj_exact_variant_mapping_not_owner_approved",
        "cj_supplier_cost_missing",
        "cj_fresh_order_freight_quote_required",
        "cj_order_changed_since_freight_quote",
        "cj_exact_variant_stock_insufficient",
        "cj_recipient_address_incomplete",
        "cj_destination_not_supported",
        "cj_order_has_no_items",
        "cj_logistics_missing_on_created_order"
      ]);
      const safe = safeErrors.has(reason) ? reason : "cj_manual_submission_failed";
      console.error("[cj-manual-submit] owner submission failed", { error: safe });
      return res.status(503).json({ ok: false, error: safe });
    }
  };
}

module.exports = { createCjManualSubmitHandler };
