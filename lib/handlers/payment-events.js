"use strict";

const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { reconcilePayment } = require("../payments/payment-reconciliation");
const { verifyPaystackWebhook, verifyFlutterwaveWebhook } = require("../payments/provider-adapters");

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

  try {
    const repository = createCheckoutRepository(database());
    let provider = webhookProvider;
    let reference = "";
    let transactionId = "";
    let orderNumber = "";

    if (webhookProvider === "paystack") {
      const signature = header(req, "x-paystack-signature");
      if (!Buffer.isBuffer(req.rawBody) || !verifyPaystackWebhook(req.rawBody, signature)) {
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.success") {
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.reference || "");
      transactionId = String(req.body?.data?.id || "");
    } else if (webhookProvider === "flutterwave") {
      if (!verifyFlutterwaveWebhook(header(req, "verif-hash"))) {
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.completed" || req.body?.data?.status !== "successful") {
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.tx_ref || "");
      transactionId = String(req.body?.data?.id || "");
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
    if (provider === "flutterwave" && !/^\\d{1,30}$/.test(transactionId)) {
      return res.status(400).json({ ok: false, error: "provider_transaction_id_required" });
    }

    const result = await reconcilePayment({
      repository, provider, reference, transactionId
    });
    if (!result.verified) {
      return res.status(409).json({ ok: false, error: "payment_not_verified" });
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
      return res.status(409).json({ ok: false, error: message });
    }
    if (message === "payment_state_transition_conflict") {
      return res.status(409).json({ ok: false, error: message });
    }
    return res.status(502).json({ ok: false, error: "payment_verification_unavailable" });
  }
};
"use strict";

const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { reconcilePayment } = require("../payments/payment-reconciliation");
const { verifyPaystackWebhook, verifyFlutterwaveWebhook } = require("../payments/provider-adapters");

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

  try {
    const repository = createCheckoutRepository(database());
    let provider = webhookProvider;
    let reference = "";
    let transactionId = "";
    let orderNumber = "";

    if (webhookProvider === "paystack") {
      const signature = header(req, "x-paystack-signature");
      if (!Buffer.isBuffer(req.rawBody) || !verifyPaystackWebhook(req.rawBody, signature)) {
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.success") {
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.reference || "");
      transactionId = String(req.body?.data?.id || "");
    } else if (webhookProvider === "flutterwave") {
      if (!verifyFlutterwaveWebhook(header(req, "verif-hash"))) {
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.completed" || req.body?.data?.status !== "successful") {
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.tx_ref || "");
      transactionId = String(req.body?.data?.id || "");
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
    if (provider === "flutterwave" && !/^\\d{1,30}$/.test(transactionId)) {
      return res.status(400).json({ ok: false, error: "provider_transaction_id_required" });
    }

    const result = await reconcilePayment({
      repository, provider, reference, transactionId
    });
    if (!result.verified) {
      return res.status(409).json({ ok: false, error: "payment_not_verified" });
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
      return res.status(409).json({ ok: false, error: message });
    }
    if (message === "payment_state_transition_conflict") {
      return res.status(409).json({ ok: false, error: message });
    }
    return res.status(502).json({ ok: false, error: "payment_verification_unavailable" });
  }
};
"use strict";

const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { reconcilePayment } = require("../payments/payment-reconciliation");
const { verifyPaystackWebhook, verifyFlutterwaveWebhook } = require("../payments/provider-adapters");
const { deliverOrderNotification } = require("../email/order-notifications");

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

  try {
    const sql = database();
    const repository = createCheckoutRepository(sql);
    let provider = webhookProvider;
    let reference = "";
    let transactionId = "";
    let orderNumber = "";

    if (webhookProvider === "paystack") {
      const signature = header(req, "x-paystack-signature");
      if (!Buffer.isBuffer(req.rawBody) || !verifyPaystackWebhook(req.rawBody, signature)) {
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.success") {
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.reference || "");
      transactionId = String(req.body?.data?.id || "");
    } else if (webhookProvider === "flutterwave") {
      if (!verifyFlutterwaveWebhook(header(req, "verif-hash"))) {
        return res.status(401).json({ ok: false, error: "webhook_signature_invalid" });
      }
      if (req.body?.event !== "charge.completed" || req.body?.data?.status !== "successful") {
        return res.status(200).json({ ok: true, ignored: true });
      }
      reference = String(req.body?.data?.tx_ref || "");
      transactionId = String(req.body?.data?.id || "");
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
    if (provider === "flutterwave" && !/^\\d{1,30}$/.test(transactionId)) {
      return res.status(400).json({ ok: false, error: "provider_transaction_id_required" });
    }

    const result = await reconcilePayment({
      repository, provider, reference, transactionId
    });
    if (!result.verified) {
      return res.status(409).json({ ok: false, error: "payment_not_verified" });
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
