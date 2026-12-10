"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCheckoutPolicies } = require("../lib/payments/checkout-policies");

test("delivery is free for every destination without supplier evidence", async () => {
  const policies = createCheckoutPolicies({ env: { NEXSORA_SHIPPING_POLICY_VERSION: "worldwide-free-v2" } });
  for (const countryCode of ["NG", "US", "GB", "CA", "AU", "JP", "BR"]) {
    const quote = await policies.quoteShipping({
      customer: { shippingAddress: { countryCode } },
      lines: [{ shippingVerifiedAt: null }, {}]
    });
    assert.deepEqual(quote, { eligible: true, amountMinor: 0, currency: "USD", policyVersion: "worldwide-free-v2" });
  }
});

test("shipping does not require a country allowlist or shipping verification fields", async () => {
  const policies = createCheckoutPolicies({ env: {} });
  const quote = await policies.quoteShipping({ customer: {}, lines: [] });
  assert.equal(quote.eligible, true);
  assert.equal(quote.amountMinor, 0);
  assert.equal(quote.currency, "USD");
});

test("checkout tax is zero without tax-rule configuration", async () => {
  const policies = createCheckoutPolicies({ env: { NEXSORA_TAX_RULES_JSON: "invalid-and-ignored" } });
  for (const countryCode of ["NG", "US", "GB", "CA", "AU"]) {
    const quote = await policies.quoteTax({
      customer: { shippingAddress: { countryCode } }, subtotalUsdCents: 100000, shippingUsdCents: 0
    });
    assert.deepEqual(quote, { eligible: true, amountMinor: 0, currency: "USD", policyVersion: "zero-checkout-tax-v1" });
  }
});

// Regression coverage for the owner-approved worldwide free-delivery and zero-tax policy.
