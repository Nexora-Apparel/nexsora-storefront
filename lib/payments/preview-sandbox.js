"use strict";

/**
 * Isolated Preview-only checkout gate. This is intentionally narrower than
 * the normal release gates: only Paystack NGN Test Mode is allowed.
 */
function isPreviewSandboxCheckoutEnabled(env = process.env) {
  return env.VERCEL_ENV === "preview" &&
    env.NEXSORA_PREVIEW_SANDBOX_CHECKOUT === "true" &&
    /^sk_test_[A-Za-z0-9]+$/.test(String(env.PAYSTACK_SECRET_KEY || "")) &&
    Boolean(String(env.PAYSTACK_WEBHOOK_SECRET || "").trim());
}

function isOrderCreationEnabled(env = process.env) {
  return env.NEXSORA_ORDER_CREATION_READY === "true" ||
    isPreviewSandboxCheckoutEnabled(env);
}

function isCheckoutEnabled(env = process.env) {
  return env.NEXSORA_CHECKOUT_READY === "true" ||
    isPreviewSandboxCheckoutEnabled(env);
}

module.exports = {
  isPreviewSandboxCheckoutEnabled,
  isOrderCreationEnabled,
  isCheckoutEnabled
};
