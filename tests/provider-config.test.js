"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { getProviderAvailability, getRecommendedProvider } = require("../lib/payments/provider-config");

test("providers remain disabled by default", () => {
  const providers = getProviderAvailability({});
  assert.deepEqual(providers.map((provider) => provider.enabled), [false, false]);
  assert.deepEqual(providers.map((provider) => provider.defaultCurrency), [null, null]);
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

test("Paystack is NGN-only and Flutterwave supports enabled USD and NGN", () => {
  const providers = getProviderAvailability({
    NEXSORA_CHECKOUT_READY: "true",
    PAYSTACK_SECRET_KEY: "test-secret",
    PAYSTACK_NGN_ENABLED: "true",
    PAYSTACK_USD_ENABLED: "true",
    FLW_SECRET_KEY: "test-secret",
    FLUTTERWAVE_USD_ENABLED: "true",
    FLUTTERWAVE_NGN_ENABLED: "true"
  });
  assert.equal(providers[0].enabled, true);
  assert.deepEqual(providers[0].currencies, ["NGN"]);
  assert.equal(providers[0].defaultCurrency, "NGN");
  assert.equal(providers[1].enabled, true);
  assert.deepEqual(providers[1].currencies, ["USD", "NGN"]);
  assert.equal(providers[1].defaultCurrency, "USD");
});

test("Flutterwave defaults to NGN only when USD has not been activated", () => {
  const providers = getProviderAvailability({
    NEXSORA_CHECKOUT_READY: "true",
    FLW_SECRET_KEY: "test-secret",
    FLUTTERWAVE_NGN_ENABLED: "true"
  });
  assert.deepEqual(providers[1].currencies, ["NGN"]);
  assert.equal(providers[1].defaultCurrency, "NGN");
});

test("location changes recommendation, not provider availability", () => {
  const providers = getProviderAvailability({
    NEXSORA_CHECKOUT_READY: "true",
    PAYSTACK_SECRET_KEY: "test-secret",
    PAYSTACK_NGN_ENABLED: "true",
    FLW_SECRET_KEY: "test-secret",
    FLUTTERWAVE_USD_ENABLED: "true",
    FLUTTERWAVE_NGN_ENABLED: "true"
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

test("Paystack live credentials are selected only behind the explicit live-key switch", () => {
  const base = {
    NEXSORA_CHECKOUT_READY: "true",
    PAYSTACK_SECRET_KEY: "sk_test_unit",
    PAYSTACK_LIVE_SECRET_KEY: "sk_live_unit",
    PAYSTACK_NGN_ENABLED: "true"
  };
  assert.equal(getProviderAvailability(base)[0].enabled, true);
  assert.equal(getProviderAvailability({ ...base, PAYSTACK_USE_LIVE_KEY: "true" })[0].enabled, true);
  assert.equal(getProviderAvailability({ ...base, PAYSTACK_USE_LIVE_KEY: "true", PAYSTACK_LIVE_SECRET_KEY: "" })[0].enabled, false);
});

test("Flutterwave live credentials require the explicit live-key switch and fail closed without a live secret", () => {
  const base = {
    NEXSORA_CHECKOUT_READY: "true",
    FLW_SECRET_KEY: "FLWSECK_TEST_unit",
    FLW_LIVE_SECRET_KEY: "FLWSECK_LIVE_unit",
    FLUTTERWAVE_USD_ENABLED: "true"
  };
  assert.equal(getProviderAvailability(base)[1].enabled, true);
  assert.equal(getProviderAvailability({ ...base, FLW_USE_LIVE_KEY: "true" })[1].enabled, true);
  assert.equal(getProviderAvailability({ ...base, FLW_USE_LIVE_KEY: "true", FLW_LIVE_SECRET_KEY: "" })[1].enabled, false);
});
