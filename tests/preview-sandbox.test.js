"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  isPreviewSandboxCheckoutEnabled,
  isPreviewSandboxFlutterwaveEnabled,
  isOrderCreationEnabled,
  isCheckoutEnabled
} = require("../lib/payments/preview-sandbox");
const { getProviderAvailability } = require("../lib/payments/provider-config");
const { initializePayment } = require("../lib/payments/provider-adapters");

const sandboxEnv = {
  VERCEL_ENV: "preview",
  NEXSORA_PREVIEW_SANDBOX_CHECKOUT: "true",
  PAYSTACK_PUBLIC_KEY: "pk_test_unit123",
  PAYSTACK_SECRET_KEY: "sk_test_unit123",
  PAYSTACK_WEBHOOK_SECRET: "whsec_preview_unit"
};

test("Preview sandbox requires Preview environment, explicit flag, and Paystack test credentials", () => {
  assert.equal(isPreviewSandboxCheckoutEnabled(sandboxEnv), true);
  assert.equal(isPreviewSandboxCheckoutEnabled({ ...sandboxEnv, VERCEL_ENV: "production" }), false);
  assert.equal(isPreviewSandboxCheckoutEnabled({ ...sandboxEnv, NEXSORA_PREVIEW_SANDBOX_CHECKOUT: "false" }), false);
  assert.equal(isPreviewSandboxCheckoutEnabled({ ...sandboxEnv, PAYSTACK_PUBLIC_KEY: "pk_live_unit123" }), false);
  assert.equal(isPreviewSandboxCheckoutEnabled({ ...sandboxEnv, PAYSTACK_SECRET_KEY: "sk_live_unit123" }), false);
  assert.equal(isPreviewSandboxCheckoutEnabled({ ...sandboxEnv, PAYSTACK_WEBHOOK_SECRET: "" }), false);
});

test("sandbox opens only Preview order and checkout gates", () => {
  assert.equal(isOrderCreationEnabled(sandboxEnv), true);
  assert.equal(isCheckoutEnabled(sandboxEnv), true);
  assert.equal(isOrderCreationEnabled({ ...sandboxEnv, VERCEL_ENV: "production" }), false);
  assert.equal(isCheckoutEnabled({}), false);
});

test("sandbox provider availability exposes Paystack NGN only", () => {
  const providers = getProviderAvailability(sandboxEnv);
  assert.deepEqual(providers.map(p => ({ id: p.id, enabled: p.enabled, currencies: p.currencies })), [
    { id: "paystack", enabled: true, currencies: ["NGN"] },
    { id: "flutterwave", enabled: false, currencies: [] }
  ]);
});

test("sandbox payment initialization rejects Flutterwave and non-NGN", async () => {
  await assert.rejects(() => initializePayment({
    provider: "flutterwave", currency: "USD", amountMinor: 100,
    email: "buyer@example.com", reference: "nxf-test-12345678",
    callbackUrl: "https://preview.example.vercel.app/callback"
  }, sandboxEnv), /explicitly enabled provider/);
  await assert.rejects(() => initializePayment({
    provider: "paystack", currency: "USD", amountMinor: 100,
    email: "buyer@example.com", reference: "nxp-test-12345678",
    callbackUrl: "https://preview.example.vercel.app/callback"
  }, sandboxEnv), /Unsupported currency/);
});

test("sandbox cannot be enabled with production mode or live Paystack key", async () => {
  await assert.rejects(() => initializePayment({
    provider: "paystack", currency: "NGN", amountMinor: 100,
    email: "buyer@example.com", reference: "nxp-test-12345678",
    callbackUrl: "https://preview.example.vercel.app/callback"
  }, { ...sandboxEnv, VERCEL_ENV: "production" }), /release gate is closed/);
  await assert.rejects(() => initializePayment({
    provider: "paystack", currency: "NGN", amountMinor: 100,
    email: "buyer@example.com", reference: "nxp-test-12345678",
    callbackUrl: "https://preview.example.vercel.app/callback"
  }, { ...sandboxEnv, PAYSTACK_SECRET_KEY: "sk_live_unit123" }), /release gate is closed/);
});


const flutterwaveSandboxEnv = {
  VERCEL_ENV: "preview",
  NEXSORA_PREVIEW_FLUTTERWAVE_SANDBOX: "true",
  FLW_SECRET_KEY: "FLWSECK_TEST-unit123",
  FLW_WEBHOOK_SECRET_HASH: "unit-webhook-hash"
};

test("Flutterwave Preview sandbox requires explicit flag, v3 Test Mode key and webhook hash", () => {
  assert.equal(isPreviewSandboxFlutterwaveEnabled(flutterwaveSandboxEnv), true);
  assert.equal(isPreviewSandboxFlutterwaveEnabled({ ...flutterwaveSandboxEnv, VERCEL_ENV: "production" }), false);
  assert.equal(isPreviewSandboxFlutterwaveEnabled({ ...flutterwaveSandboxEnv, NEXSORA_PREVIEW_FLUTTERWAVE_SANDBOX: "false" }), false);
  assert.equal(isPreviewSandboxFlutterwaveEnabled({ ...flutterwaveSandboxEnv, FLW_SECRET_KEY: "FLWSECK_LIVE-unit123" }), false);
  assert.equal(isPreviewSandboxFlutterwaveEnabled({ ...flutterwaveSandboxEnv, FLW_WEBHOOK_SECRET_HASH: "" }), false);
  assert.equal(isPreviewSandboxFlutterwaveEnabled({ ...flutterwaveSandboxEnv, FLW_API_VERSION: "v4" }), false);
});

test("Flutterwave sandbox exposes USD only and cannot unlock Paystack", async () => {
  const providers = getProviderAvailability(flutterwaveSandboxEnv);
  assert.deepEqual(providers.map(p => ({ id: p.id, enabled: p.enabled, currencies: p.currencies })), [
    { id: "paystack", enabled: false, currencies: [] },
    { id: "flutterwave", enabled: true, currencies: ["USD"] }
  ]);
  await assert.rejects(() => initializePayment({
    provider: "flutterwave", currency: "NGN", amountMinor: 100,
    email: "buyer@example.com", reference: "nxf-test-12345678",
    callbackUrl: "https://preview.example.vercel.app/callback"
  }, flutterwaveSandboxEnv), /explicitly enabled provider/);
  await assert.rejects(() => initializePayment({
    provider: "paystack", currency: "NGN", amountMinor: 100,
    email: "buyer@example.com", reference: "nxp-test-12345678",
    callbackUrl: "https://preview.example.vercel.app/callback"
  }, flutterwaveSandboxEnv), /explicitly enabled provider/);
});
