"use strict";

/**
 * Isolated Preview-only checkout gates. Provider modes are independently
 * opted in and require provider-specific Test Mode credentials.
 */
function isPreviewSandboxPaystackEnabled(env = process.env) {
  return env.VERCEL_ENV === "preview" &&
    env.NEXSORA_PREVIEW_SANDBOX_CHECKOUT === "true" &&
    /^pk_test_[A-Za-z0-9]+$/.test(String(env.PAYSTACK_PUBLIC_KEY || "")) &&
    /^sk_test_[A-Za-z0-9]+$/.test(String(env.PAYSTACK_SECRET_KEY || "")) &&
    Boolean(String(env.PAYSTACK_WEBHOOK_SECRET || "").trim());
}

function isPreviewSandboxFlutterwaveEnabled(env = process.env) {
  return env.VERCEL_ENV === "preview" &&
    env.NEXSORA_PREVIEW_FLUTTERWAVE_SANDBOX === "true" &&
    /^FLWSECK_TEST-[A-Za-z0-9_-]+$/.test(String(env.FLW_SECRET_KEY || "")) &&
    Boolean(String(env.FLW_WEBHOOK_SECRET_HASH || "").trim()) &&
    env.FLW_API_VERSION !== "v4";
}

function isPreviewSandboxCheckoutEnabled(env = process.env) {
  return isPreviewSandboxPaystackEnabled(env) || isPreviewSandboxFlutterwaveEnabled(env);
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
  isPreviewSandboxPaystackEnabled,
  isPreviewSandboxFlutterwaveEnabled,
  isOrderCreationEnabled,
  isCheckoutEnabled
};
