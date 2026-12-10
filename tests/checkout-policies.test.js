"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCheckoutPolicies, parseTaxRules } = require("../lib/payments/checkout-policies");

const customer = { shippingAddress: { countryCode: "NG" } };
const now = Date.parse("2026-12-10T12:00:00.000Z");

test("shipping is free only for allowlisted destinations and verified products", async () => {
  const policies = createCheckoutPolicies({
    env: { NEXSORA_SHIPPING_COUNTRIES: "NG,US", NEXSORA_SHIPPING_POLICY_VERSION: "shipping-2026-12" }
  });
  const verified = await policies.quoteShipping({ customer, lines: [{ shippingVerifiedAt: "2026-12-10T10:00:00Z" }] });
  assert.deepEqual(verified, {
    eligible: true, amountMinor: 0, currency: "USD", policyVersion: "shipping-2026-12"
  });
  const unverified = await policies.quoteShipping({ customer, lines: [{ shippingVerifiedAt: null }] });
  assert.equal(unverified.eligible, false);
  assert.equal(unverified.reason, "product_shipping_not_verified");
  const unsupported = await policies.quoteShipping({
    customer: { shippingAddress: { countryCode: "GB" } },
    lines: [{ shippingVerifiedAt: "2026-12-10T10:00:00Z" }]
  });
  assert.equal(unsupported.reason, "destination_not_enabled");
});

test("tax requires an explicit country rule and uses integer basis-point rounding", async () => {
  const policies = createCheckoutPolicies({
    env: {
      NEXSORA_TAX_RULES_JSON: JSON.stringify({
        NG: { rateBps: 750, appliesToShipping: true, policyVersion: "ng-tax-v1" }
      })
    }
  });
  const quote = await policies.quoteTax({ customer, subtotalUsdCents: 10001, shippingUsdCents: 100 });
  assert.equal(quote.eligible, true);
  assert.equal(quote.amountMinor, 758);
  assert.equal(quote.policyVersion, "ng-tax-v1");
  const missing = await policies.quoteTax({
    customer: { shippingAddress: { countryCode: "US" } },
    subtotalUsdCents: 10000, shippingUsdCents: 0
  });
  assert.equal(missing.eligible, false);
  assert.equal(missing.reason, "tax_rule_not_configured");
});

test("invalid tax configuration fails closed", () => {
  assert.throws(() => parseTaxRules("{broken"), /tax_policy_configuration_invalid/);
  assert.throws(() => parseTaxRules(JSON.stringify({
    NG: { rateBps: -1, appliesToShipping: false, policyVersion: "v1" }
  })), /tax_policy_configuration_invalid/);
});

test("FX quote requires HTTPS, exact currencies, source, policy version and freshness", async () => {
  const env = {
    NEXSORA_FX_API_URL: "https://fx.example.test/latest",
    NEXSORA_FX_SOURCE: "contracted-fx-provider",
    NEXSORA_FX_POLICY_VERSION: "fx-contract-v1",
    NEXSORA_FX_MAX_AGE_SECONDS: "900"
  };
  const policies = createCheckoutPolicies({
    env,
    now: () => now,
    fetchImpl: async url => {
      assert.equal(url.href, env.NEXSORA_FX_API_URL);
      return {
        ok: true,
        json: async () => ({
          base: "USD", quote: "NGN", rate: "1500.25",
          timestamp: "2026-12-10T11:55:00.000Z"
        })
      };
    }
  });
  const quote = await policies.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN" });
  assert.equal(quote.rate, "1500.25");
  assert.equal(quote.source, "contracted-fx-provider");
  assert.equal(quote.roundingRule, "half-up");
  assert.equal(quote.policyVersion, "fx-contract-v1");
});

test("FX quote rejects stale data and non-HTTPS endpoints", async () => {
  const stale = createCheckoutPolicies({
    env: {
      NEXSORA_FX_API_URL: "https://fx.example.test/latest",
      NEXSORA_FX_SOURCE: "provider",
      NEXSORA_FX_POLICY_VERSION: "v1"
    },
    now: () => now,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        base: "USD", quote: "NGN", rate: "1500",
        timestamp: "2026-12-10T10:00:00.000Z"
      })
    })
  });
  await assert.rejects(stale.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN" }), /fx_quote_invalid_or_stale/);
  const insecure = createCheckoutPolicies({ env: { NEXSORA_FX_API_URL: "http://fx.example.test" } });
  await assert.rejects(insecure.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN" }), /fx_policy_not_configured/);
});
