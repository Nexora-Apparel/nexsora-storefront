"use strict";

const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { reconcilePayment } = require("../payments/payment-reconciliation");
const { verifyPaystackWebhookHeaders, getPaystackWebhookDiagnostics, verifyFlutterwaveWebhook, verifyFlutterwaveV4Webhook, isValidFlutterwaveTransactionId, isValidFlutterwaveV4ChargeId } = require("../payments/provider-adapters");
const { deliverOrderNotification } = require("../email/order-notifications");
const { submitPaidOrderToCJ } = require("../cj/order-submission");
const { normalizeFlutterwaveV3Webhook } = require("../payments/flutterwave-webhook-normalizer");

function routeName(req) {
  const raw = req.query?.route;
  return Array.isArray(raw) ? raw.join("/") : String(raw || "");
}

function header(req, name) {
  return req.headers?.[name.toLowerCase()] || "";
}

function createPaymentEventsHandler(overrides = {}) {
  const dependencies = {
    database,
    setSecurityHeaders,
    rejectMethod,
    createCheckoutRepository,
    reconcilePayment,
    verifyPaystackWebhookHeaders,
    getPaystackWebhookDiagnostics,
    verifyFlutterwaveWebhook,
    verifyFlutterwaveV4Webhook,
    isValidFlutterwaveTransactionId,
    isValidFlutterwaveV4ChargeId,
    deliverOrderNotification,
    submitPaidOrderToCJ,
    normalizeFlutterwaveV3Webhook,
    ...overrides
  };

  return async (req, res) => {
    const {
      database,
      setSecurityHeaders,
      rejectMethod,
      createCheckoutRepository,
      reconcilePayment,
      verifyPaystackWebhookHeaders,
      getPaystackWebhookDiagnostics,
      verifyFlutterwaveWebhook,
      verifyFlutterwaveV4Webhook,
      isValidFlutterwaveTransactionId,
      isValidFlutterwaveV4ChargeId,
      deliverOrderNotification,
      submitPaidOrderToCJ,
      normalizeFlutterwaveV3Webhook
    } = dependencies;

  setSecurityHeaders(res);
  const route = routeName(req);
  const webhookProvider = route === "webhooks/paystack" ? "paystack"
    : route === "webhooks/flutterwave" ? "flutterwave" : null;

  if (webhookProvider && req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!webhookProvider && req.method !== "GET") return rejectMethod(res, ["GET"]);

  // Log only receipt metadata. Never log payloads, signatures, secrets, references, or customer data.
  if (webhookProvider === "flutterwave") {
    const bodyObject = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
    const dataObject = bodyObject.data && typeof bodyObject.data === "object" && !Array.isArray(bodyObject.data) ? bodyObject.data : {};
    console.info("flutterwave_webhook_received", {
      apiVersion: process.env.FLW_API_VERSION === "v4" ? "v4" : "v3",
      eventType: String(bodyObject.event || bodyObject.type || bodyObject["event.type"] || "missing").slice(0, 40),
      paymentStatus: String(dataObject.status || bodyObject.status || "missing").slice(0, 40),
      bodyKind: Array.isArray(req.body) ? "array" : typeof req.body,
      topLevelKeys: Object.keys(bodyObject).slice(0, 20),
      dataKeys: Object.keys(dataObject).slice(0, 30),
      rawBodyBytes: Buffer.isBuffer(req.rawBody) ? req.rawBody.length : 0
    });
  }

  try {
    const sql = database();
    const repository = createCheckoutRepository(sql);
    let provider = webhookProvider;
    let reference = "";
    let transactionId = "";
    let orderNumber = "";

    if (webhookProvider === "paystack") {
      const paystackDiagnostics = getPaystackWebhookDiagnostics(req.rawBody, req.headers);
      if (!paystackDiagnostics.rawBodyPresent ||
          !(paystackDiagnostics.modernSignatureValid || paystackDiagnostics.legacySignatureValid)) {
        // Never log request bodies, signature values, secrets, customer data, or payment identifiers.
        console.warn("paystack_webhook_signature_rejected", paystackDiagnostics);
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.success") {
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.reference || "");
      transactionId = String(req.body?.data?.id || "");
    } else if (webhookProvider === "flutterwave") {
      if (process.env.FLW_API_VERSION === "v4") {
        if (!Buffer.isBuffer(req.rawBody) ||
            !verifyFlutterwaveV4Webhook(req.rawBody, header(req, "flutterwave-signature"))) {
          console.warn("flutterwave_webhook_signature_rejected", { apiVersion: "v4" });
          return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
        }
        if (req.body?.type !== "charge.completed" || req.body?.data?.status !== "succeeded") {
          console.info("flutterwave_webhook_ignored", {
            apiVersion: "v4",
            reason: "event_or_status_mismatch",
            eventType: String(req.body?.event || req.body?.type || req.body?.["event.type"] || "missing").slice(0, 40),
            paymentStatus: String(req.body?.data?.status || req.body?.status || "missing").slice(0, 40)
          });
          return res.status(200).json({ ok: true, ignored: true });
        }
        reference = String(req.body?.data?.reference || "");
        transactionId = String(req.body?.data?.id || "");
      } else {
        if (!verifyFlutterwaveWebhook(header(req, "verif-hash"))) {
          console.warn("flutterwave_webhook_signature_rejected", { apiVersion: "v3" });
          return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
        }
        const normalizedWebhook = normalizeFlutterwaveV3Webhook(req.body);
        if (!normalizedWebhook) {
          console.info("flutterwave_webhook_ignored", {
            apiVersion: "v3",
            reason: "event_or_status_mismatch",
            eventType: String(req.body?.event || req.body?.type || req.body?.["event.type"] || "missing").slice(0, 40),
            paymentStatus: String(req.body?.data?.status || req.body?.status || "missing").slice(0, 40)
          });
          return res.status(200).json({ ok: true, ignored: true });
        }
        reference = normalizedWebhook.reference;
        transactionId = normalizedWebhook.transactionId;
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

    if (!reference) {
      if (webhookProvider === "flutterwave") {
        console.warn("flutterwave_webhook_rejected", { reason: "payment_reference_missing" });
      }
      return res.status(400).json({ ok: false, error: "payment_reference_required" });
    }
    if (provider === "flutterwave" && !(process.env.FLW_API_VERSION === "v4" ? isValidFlutterwaveV4ChargeId(transactionId) : isValidFlutterwaveTransactionId(transactionId))) {
      if (webhookProvider === "flutterwave") {
        console.warn("flutterwave_webhook_rejected", { reason: "provider_transaction_id_invalid" });
      }
      return res.status(400).json({ ok: false, error: "provider_transaction_id_required" });
    }

    const result = await reconcilePayment({
      repository, provider, reference, transactionId
    });
    if (!result.verified) {
      if (webhookProvider === "flutterwave") {
        console.warn("flutterwave_webhook_reconciliation_failed", { reason: "payment_not_verified" });
      }
      return res.status(409).json({ ok: false, error: "payment_not_verified" });
    }
    if (webhookProvider === "flutterwave") {
      console.info("flutterwave_webhook_reconciled", {
        apiVersion: process.env.FLW_API_VERSION === "v4" ? "v4" : "v3",
        duplicate: Boolean(result.duplicate),
        outcome: "verified"
      });
    }
    try {
      await deliverOrderNotification({ sql, orderId: result.orderId, event: "order_confirmation" });
    } catch { /* Email delivery must never reverse a verified payment. */ }
    if (process.env.NEXSORA_ORDER_CREATION_READY === "true") {
      try { await submitPaidOrderToCJ({ sql, orderId: result.orderId }); }
      catch (error) {
        console.error("[cj-auto-submit] supplier order blocked for owner review", {
          orderId: String(result.orderId || "").slice(0, 36),
          reason: String(error?.message || "cj_submission_failed").replace(/[\\r\\n\\t]/g, " ").slice(0, 120)
        });
      }
    }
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
    if (message === "payment_attempt_not_found") {
      return res.status(404).json({ ok: false, error: message });
    }
    if (message === "payment_provider_mismatch" || message === "payment_attempt_not_reconcilable") {
      if (webhookProvider === "flutterwave") {
        console.warn("flutterwave_webhook_reconciliation_failed", { reason: message });
      }
      return res.status(409).json({ ok: false, error: message });
    }
    if (message === "payment_state_transition_conflict") {
      if (webhookProvider === "flutterwave") {
        console.warn("flutterwave_webhook_reconciliation_failed", { reason: message });
      }
      return res.status(409).json({ ok: false, error: message });
    }
    if (webhookProvider === "flutterwave") {
      console.error("flutterwave_webhook_processing_error", {
        errorName: String(error?.name || "Error").slice(0, 60)
      });
    }
    return res.status(502).json({ ok: false, error: "payment_verification_unavailable" });
  }
  };
}

module.exports = createPaymentEventsHandler();
module.exports.createPaymentEventsHandler = createPaymentEventsHandler;
