"use strict";

const { createHash } = require("node:crypto");
const { clientIp } = require("../admin-rate-limit");
const { database, setSecurityHeaders, rejectMethod, sameOrigin } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { createCheckoutPolicies } = require("../payments/checkout-policies");
const { prepareCheckout, isReusableCheckoutAttempt } = require("../payments/checkout-service");
const { initializePayment } = require("../payments/provider-adapters");
const { isOrderCreationEnabled, isPreviewSandboxCheckoutEnabled } = require("../payments/preview-sandbox");

async function consumeCheckoutLimit(sql, key, limit) {
  const rows = await sql`
    INSERT INTO checkout_attempt_limits (key_hash, window_started_at, attempts, updated_at)
    VALUES (${createHash("sha256").update(key).digest("hex")}, now(), 1, now())
    ON CONFLICT (key_hash) DO UPDATE SET
      attempts = CASE
        WHEN checkout_attempt_limits.window_started_at < now() - interval '1 hour'
        THEN 1 ELSE checkout_attempt_limits.attempts + 1 END,
      window_started_at = CASE
        WHEN checkout_attempt_limits.window_started_at < now() - interval '1 hour'
        THEN now() ELSE checkout_attempt_limits.window_started_at END,
      updated_at = now()
    WHERE checkout_attempt_limits.window_started_at < now() - interval '1 hour'
       OR checkout_attempt_limits.attempts < ${limit}
    RETURNING attempts
  `;
  return rows.length > 0;
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });
  if (!isOrderCreationEnabled(process.env)) {
    return res.status(503).json({ ok: false, error: "checkout_not_ready" });
  }

  const sandboxMode = isPreviewSandboxCheckoutEnabled(process.env);
  const callbackUrl = sandboxMode && process.env.VERCEL_URL
    ? "https://" + process.env.VERCEL_URL + "/api/payment-return"
    : process.env.NEXSORA_CHECKOUT_CALLBACK_URL;
  try {
    if (!callbackUrl || new URL(callbackUrl).protocol !== "https:") {
      return res.status(503).json({ ok: false, error: "checkout_callback_not_configured" });
    }
  } catch {
    return res.status(503).json({ ok: false, error: "checkout_callback_not_configured" });
  }
  if (isPreviewSandboxCheckoutEnabled(process.env)) {
    const previewHost = String(process.env.VERCEL_URL || "").toLowerCase();
    let callbackHost = "";
    try { callbackHost = new URL(callbackUrl).host.toLowerCase(); } catch {}
    if (!previewHost || callbackHost !== previewHost || !callbackHost.endsWith(".vercel.app")) {
      return res.status(503).json({ ok: false, error: "preview_sandbox_callback_mismatch" });
    }
  }

  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const sql = database();
    const email = String(body.customer?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ ok: false, error: "checkout_request_invalid" });
    }
    const ipAllowed = await consumeCheckoutLimit(sql, "ip|" + clientIp(req), 10);
    const emailAllowed = await consumeCheckoutLimit(sql, "email|" + email, 5);
    if (!ipAllowed || !emailAllowed) {
      res.setHeader("Retry-After", "3600");
      return res.status(429).json({ ok: false, error: "checkout_rate_limited" });
    }
    const repository = createCheckoutRepository(sql);
    const policies = createCheckoutPolicies();
    const prepared = await prepareCheckout({ body, repository, policies });

    if (prepared.replay) {
      if (!isReusableCheckoutAttempt(prepared.existing)) {
        const alreadyPaid = prepared.existing?.paymentStatus === "successful" ||
          prepared.existing?.orderStatus === "paid";
        return res.status(409).json({
          ok: false,
          error: alreadyPaid ? "order_already_paid" : "checkout_attempt_not_reusable"
        });
      }
      return res.status(200).json({
        ok: true, replay: true,
        checkoutUrl: prepared.existing.checkoutUrl,
        orderId: prepared.existing.orderId,
        paymentAttemptId: prepared.existing.paymentAttemptId,
        provider: prepared.existing.provider,
        currency: prepared.existing.currency,
        amountMinor: Number(prepared.existing.amountMinor)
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
