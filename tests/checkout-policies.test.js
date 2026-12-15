"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCheckoutPolicies, FX_ENDPOINT, FX_SOURCE, FX_POLICY_VERSION } = require("../lib/payments/checkout-policies");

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

test("USD to NGN quote uses the daily keyless provider rate and records its source", async () => {
  const now = new Date("2026-12-10T22:00:00.000Z");
  let requested;
  const policies = createCheckoutPolicies({
    env: {}, now: () => now,
    fetchImpl: async (url, options) => {
      requested = { url, options };
      return {
        ok: true,
        json: async () => ({
          result: "success", base_code: "USD", rates: { NGN: 1450.25 },
          time_last_update_unix: Math.floor(new Date("2026-12-10T00:00:00.000Z").getTime() / 1000)
        })
      };
    }
  });
  const quote = await policies.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN" });
  assert.equal(requested.url, FX_ENDPOINT);
  assert.equal(requested.options.method, "GET");
  assert.equal(quote.rate, "1450.25");
  assert.equal(quote.source, FX_SOURCE);
  assert.equal(quote.policyVersion, FX_POLICY_VERSION);
  assert.equal(quote.roundingRule, "half-up");
  assert.equal(quote.quotedAt, "2026-12-10T00:00:00.000Z");
});

test("configured USD/NGN rate overrides the daily provider and is validated", async () => {
  const now=new Date("2026-12-10T22:00:00.000Z");let requested=false;
  const policies=createCheckoutPolicies({env:{NEXSORA_USD_NGN_RATE:"1475.50"},now:()=>now,fetchImpl:async()=>{requested=true;throw Error("should not fetch");}});
  const quote=await policies.quoteFx({baseCurrency:"USD",quoteCurrency:"NGN"});
  assert.equal(quote.rate,"1475.50");assert.equal(quote.source,"NEXSORA configured USD/NGN rate");assert.equal(quote.quotedAt,now.toISOString());assert.equal(requested,false);
  const invalid=createCheckoutPolicies({env:{NEXSORA_USD_NGN_RATE:"0"},now:()=>now});
  await assert.rejects(invalid.quoteFx({baseCurrency:"USD",quoteCurrency:"NGN"}),/invalid_or_stale/);
});

test("FX quote rejects unsupported pairs, failed provider responses, and stale rates", async () => {
  const now = new Date("2026-12-10T22:00:00.000Z");
  const stale = createCheckoutPolicies({
    env: {}, now: () => now,
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
        result: "success", base_code: "USD", rates: { NGN: 1500 },
        time_last_update_unix: Math.floor(new Date("2026-12-08T00:00:00.000Z").getTime() / 1000)
      })
    })
  });
  await assert.rejects(stale.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN" }), /stale/);
  await assert.rejects(stale.quoteFx({ baseCurrency: "EUR", quoteCurrency: "NGN" }), /unsupported/);
  const failed = createCheckoutPolicies({ env: {}, fetchImpl: async () => ({ ok: false }) });
  await assert.rejects(failed.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN" }), /unavailable/);
});

test("checkout replay reuses only an active pending checkout session", () => {
  const { isReusableCheckoutAttempt } = require("../lib/payments/checkout-service");
  assert.equal(isReusableCheckoutAttempt({
    orderStatus: "pending", paymentStatus: "initiated", checkoutUrl: "https://pay.example/checkout"
  }), true);
  assert.equal(isReusableCheckoutAttempt({
    orderStatus: "paid", paymentStatus: "successful", checkoutUrl: "https://pay.example/checkout"
  }), false);
  assert.equal(isReusableCheckoutAttempt({
    orderStatus: "pending", paymentStatus: "pending", checkoutUrl: null
  }), false);
});
