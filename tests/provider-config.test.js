"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { getProviderAvailability, getRecommendedProvider } = require("../lib/payments/provider-config");

test("providers remain disabled by default", () => {
  const providers = getProviderAvailability({});
  assert.deepEqual(providers.map((provider) => provider.enabled), [false, false]);
  assert.equal(getRecommendedProvider("NG", providers), null);
});

test("credentials alone cannot enable checkout", () => {
  const providers = getProviderAvailability({
    PAYSTACK_SECRET_KEY: "test-secret",
    FLW_SECRET_KEY: "test-secret",
    PAYSTACK_NGN_ENABLED: "true",
    FLUTTERWAVE_USD_ENABLED: "true"
  });
  assert.deepEqual(providers.map((provider) => provider.enabled), [false, false]);
});

test("each provider requires release readiness, credentials, and an enabled currency", () => {
  const providers = getProviderAvailability({
    NEXSORA_CHECKOUT_READY: "true",
    PAYSTACK_SECRET_KEY: "test-secret",
    PAYSTACK_NGN_ENABLED: "true",
    FLW_SECRET_KEY: "test-secret",
    FLUTTERWAVE_USD_ENABLED: "true"
  });
  assert.equal(providers[0].enabled, true);
  assert.deepEqual(providers[0].currencies, ["NGN"]);
  assert.equal(providers[1].enabled, true);
  assert.deepEqual(providers[1].currencies, ["USD"]);
});

test("location changes recommendation, not provider availability", () => {
  const providers = getProviderAvailability({
    NEXSORA_CHECKOUT_READY: "true",
    PAYSTACK_SECRET_KEY: "test-secret",
    PAYSTACK_NGN_ENABLED: "true",
    FLW_SECRET_KEY: "test-secret",
    FLUTTERWAVE_USD_ENABLED: "true"
  });
  assert.equal(getRecommendedProvider("NG", providers), "paystack");
  assert.equal(getRecommendedProvider("US", providers), "flutterwave");
  assert.equal(providers.every((provider) => provider.enabled), true);
});

test("recommendation falls back to the only enabled provider", () => {
  const providers = getProviderAvailability({
    NEXSORA_CHECKOUT_READY: "true",
    PAYSTACK_SECRET_KEY: "test-secret",
    PAYSTACK_NGN_ENABLED: "true"
  });
  assert.equal(getRecommendedProvider("US", providers), "paystack");
});
