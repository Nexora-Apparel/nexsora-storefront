"use strict";

const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { reconcilePayment } = require("../payments/payment-reconciliation");
const { verifyPaystackWebhookHeaders, getPaystackWebhookDiagnostics, verifyFlutterwaveWebhook, verifyFlutterwaveV4Webhook, isValidFlutterwaveTransactionId, isValidFlutterwaveV4ChargeId } = require("../payments/provider-adapters");
const { deliverOrderNotification } = require("../email/order-notifications");
const { logWebhookEvent } = require("../payments/webhook-observability");

function routeName(req) {
  const raw = req.query?.route;
  return Array.isArray(raw) ? raw.join("/") : String(raw || "");
}

function header(req, name) {
  return req.headers?.[name.toLowerCase()] || "";
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  const route = routeName(req);
  const webhookProvider = route === "webhooks/paystack" ? "paystack"
    : route === "webhooks/flutterwave" ? "flutterwave" : null;

  if (webhookProvider && req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!webhookProvider && req.method !== "GET") return rejectMethod(res, ["GET"]);

  let provider = webhookProvider;
  let reference = "";
  let transactionId = "";

  try {
    const sql = database();
    const repository = createCheckoutRepository(sql);
    let orderNumber = "";

    if (webhookProvider === "paystack") {
      const paystackDiagnostics = getPaystackWebhookDiagnostics(req.rawBody, req.headers);
      if (!paystackDiagnostics.rawBodyPresent ||
          !(paystackDiagnostics.modernSignatureValid || paystackDiagnostics.legacySignatureValid)) {
        logWebhookEvent("payment_webhook_signature_rejected", {
          provider, outcome: "rejected", reason: "signature_invalid"
        });
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.success") {
        logWebhookEvent("payment_webhook_ignored", { provider, outcome: "ignored", reason: "event_not_actionable", providerEvent: String(req.body?.type || req.body?.event || ""), providerStatus: String(req.body?.data?.status || ""), payloadKeys: Object.keys(req.body || {}), dataKeys: Object.keys(req.body?.data || {}) });
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.reference || "");
      transactionId = String(req.body?.data?.id || "");
    } else if (webhookProvider === "flutterwave") {
      if (process.env.FLW_API_VERSION === "v4") {
        if (!Buffer.isBuffer(req.rawBody) ||
            !verifyFlutterwaveV4Webhook(req.rawBody, header(req, "flutterwave-signature"))) {
          logWebhookEvent("payment_webhook_signature_rejected", {
            provider, outcome: "rejected", reason: "signature_invalid"
          });
          return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
        }
        if (req.body?.type !== "charge.completed" || req.body?.data?.status !== "succeeded") {
          logWebhookEvent("payment_webhook_ignored", { provider, outcome: "ignored", reason: "event_not_actionable", providerEvent: String(req.body?.type || req.body?.event || ""), providerStatus: String(req.body?.data?.status || "") });
          return res.status(200).json({ ok: true, ignored: true });
        }
        reference = String(req.body?.data?.reference || "");
        transactionId = String(req.body?.data?.id || "");
      } else {
        if (!verifyFlutterwaveWebhook(header(req, "verif-hash"))) {
          logWebhookEvent("payment_webhook_signature_rejected", {
            provider, outcome: "rejected", reason: "signature_invalid"
          });
          return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
        }
        const nestedData = req.body?.data && typeof req.body.data === "object" && !Array.isArray(req.body.data)
          ? req.body.data
          : null;
        const transaction = nestedData || req.body || {};
        const eventName = String(req.body?.event || req.body?.type || "");
        const transactionStatus = String(transaction.status || "");
        const actionable = transactionStatus === "successful" &&
          (nestedData ? eventName === "charge.completed" : !eventName);
        if (!actionable) {
          logWebhookEvent("payment_webhook_ignored", {
            provider, outcome: "ignored", reason: "event_not_actionable",
            providerEvent: eventName, providerStatus: transactionStatus,
            payloadKeys: Object.keys(req.body || {}), dataKeys: Object.keys(nestedData || {})
          });
          return res.status(200).json({ ok: true, ignored: true });
        }
        reference = String(transaction.tx_ref || transaction.txRef || "");
        transactionId = String(transaction.id || "");
      }
    } else {
      reference = String(req.query?.reference || req.query?.tx_ref || "");
      transactionId = String(req.query?.transaction_id || req.query?.id || "");
      if (!reference) return res.status(400).json({ ok: false, error: "payment_reference_required" });
      const attempt = await repository.findByProviderReference(reference);
      if (!attempt) return res.status(404).json({ ok: false, error: "payment_attempt_not_found" });
      provider = attempt.provider;
      orderNumber = attempt.orderNumber || "";
    }

    if (!reference) return res.status(400).json({ ok: false, error: "payment_reference_required" });
    if (provider === "flutterwave" && !(process.env.FLW_API_VERSION === "v4" ? isValidFlutterwaveV4ChargeId(transactionId) : isValidFlutterwaveTransactionId(transactionId))) {
      if (webhookProvider) {
        logWebhookEvent("payment_webhook_rejected", {
          provider, reference, transactionId, outcome: "rejected", reason: "transaction_id_invalid"
        });
      }
      return res.status(400).json({ ok: false, error: "provider_transaction_id_required" });
    }

    if (webhookProvider) {
      logWebhookEvent("payment_webhook_received", {
        provider, reference, transactionId, outcome: "accepted"
      });
    }

    const result = await reconcilePayment({
      repository, provider, reference, transactionId
    });
    if (!result.verified) {
      if (webhookProvider) {
        logWebhookEvent("payment_webhook_reconciled", {
          provider, reference, transactionId, outcome: "not_verified", duplicate: false
        });
      }
      return res.status(409).json({ ok: false, error: "payment_not_verified" });
    }
    if (webhookProvider) {
      logWebhookEvent("payment_webhook_reconciled", {
        provider, reference, transactionId, outcome: "verified", duplicate: result.duplicate
      });
    }
    try {
      await deliverOrderNotification({ sql, orderId: result.orderId, event: "order_confirmation" });
    } catch { /* Email delivery must never reverse a verified payment. */ }
    if (!webhookProvider && orderNumber) {
      res.statusCode = 303;
      res.setHeader("Location", "/track-order/?order=" + encodeURIComponent(orderNumber) + "&payment=verified");
      return res.end();
    }
    return res.status(200).json({
      ok: true,
      payment: "verified",
      duplicate: result.duplicate,
      orderId: result.orderId,
      orderNumber: orderNumber || undefined
    });
  } catch (error) {
    const message = String(error?.message || "");
    if (webhookProvider) {
      const safeReason = [
        "payment_attempt_not_found",
        "payment_provider_mismatch",
        "payment_attempt_not_reconcilable",
        "payment_state_transition_conflict"
      ].includes(message) ? message : "internal_error";
      logWebhookEvent("payment_webhook_failed", {
        provider, reference, transactionId, outcome: "failed", reason: safeReason
      });
    }
    if (message === "payment_attempt_not_found") {
      return res.status(404).json({ ok: false, error: message });
    }
    if (message === "payment_provider_mismatch" || message === "payment_attempt_not_reconcilable") {
      return res.status(409).json({ ok: false, error: message });
    }
    if (message === "payment_state_transition_conflict") {
      return res.status(409).json({ ok: false, error: message });
    }
    return res.status(502).json({ ok: false, error: "payment_verification_unavailable" });
  }
};
