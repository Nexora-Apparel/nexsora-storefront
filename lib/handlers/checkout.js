"use strict";

const { database, setSecurityHeaders, rejectMethod, sameOrigin } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { createCheckoutPolicies } = require("../payments/checkout-policies");
const { prepareCheckout } = require("../payments/checkout-service");
const { initializePayment } = require("../payments/provider-adapters");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });
  if (process.env.NEXSORA_ORDER_CREATION_READY !== "true") {
    return res.status(503).json({ ok: false, error: "checkout_not_ready" });
  }

  const callbackUrl = process.env.NEXSORA_CHECKOUT_CALLBACK_URL;
  try {
    if (!callbackUrl || new URL(callbackUrl).protocol !== "https:") {
      return res.status(503).json({ ok: false, error: "checkout_callback_not_configured" });
    }
  } catch {
    return res.status(503).json({ ok: false, error: "checkout_callback_not_configured" });
  }

  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const sql = database();
    const repository = createCheckoutRepository(sql);
    const policies = createCheckoutPolicies();
    const prepared = await prepareCheckout({ body, repository, policies });

    if (prepared.replay && prepared.existing?.checkoutUrl) {
      return res.status(200).json({
        ok: true, replay: true,
        checkoutUrl: prepared.existing.checkoutUrl,
        orderId: prepared.existing.orderId,
        paymentAttemptId: prepared.existing.paymentAttemptId
      });
    }

    const existing = prepared.replay ? prepared.existing : null;
    const provider = existing?.provider || body.provider;
    const currency = existing?.currency || prepared.currency;
    const amountMinor = existing ? Number(existing.amountMinor) : prepared.amountMinor;
    const reference = existing?.providerReference || prepared.order.providerReference;
    const orderId = existing?.orderId || prepared.order.orderId;
    const paymentAttemptId = existing?.paymentAttemptId || prepared.order.paymentAttemptId;
    const initialized = await initializePayment({
      provider,
      currency,
      amountMinor,
      email: body.customer?.email,
      reference,
      callbackUrl,
      metadata: { orderId, paymentAttemptId }
    });
    const saved = await repository.setCheckoutUrl(paymentAttemptId, initialized.checkoutUrl);
    return res.status(201).json({
      ok: true,
      replay: false,
      checkoutUrl: saved.checkoutUrl,
      orderId,
      paymentAttemptId,
      provider,
      currency,
      amountMinor
    });
  } catch (error) {
    const message = String(error?.message || "");
    const known = new Set([
      "order_creation_release_gate_closed",
      "shipping_not_available", "tax_not_available",
      "shipping_or_tax_policy_not_configured", "fx_policy_not_configured",
      "fx_quote_invalid", "fx_quote_invalid_or_stale",
      "selected_payment_method_unavailable", "payment_total_must_be_positive",
      "checkout_callback_not_configured"
    ]);
    if (message === "selected_payment_method_unavailable") {
      return res.status(409).json({ ok: false, error: message });
    }
    if (message.includes("Payment provider request failed") ||
        message.includes("did not return a checkout URL")) {
      return res.status(502).json({ ok: false, error: "payment_provider_unavailable" });
    }
    if (known.has(message) || message.endsWith("_not_configured") || message.endsWith("_not_available")) {
      return res.status(503).json({ ok: false, error: message });
    }
    return res.status(400).json({ ok: false, error: "checkout_request_invalid" });
  }
};
