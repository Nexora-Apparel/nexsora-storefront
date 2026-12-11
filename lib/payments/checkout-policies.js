"use strict";

const FX_ENDPOINT = "https://open.er-api.com/v6/latest/USD";
const FX_SOURCE = "ExchangeRate-API Open Access";
const FX_POLICY_VERSION = "exchange-rate-api-open-access-daily-v1";
const MAX_RATE_AGE_MS = 36 * 60 * 60 * 1000;

function createCheckoutPolicies({ env = process.env, fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  const shippingVersion = String(env.NEXSORA_SHIPPING_POLICY_VERSION || "worldwide-free-delivery-v1");
  const taxVersion = String(env.NEXSORA_TAX_POLICY_VERSION || "zero-checkout-tax-v1");
  return {
    async quoteShipping() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: shippingVersion };
    },
    async quoteTax() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: taxVersion };
    },
    async quoteFx({ baseCurrency, quoteCurrency } = {}) {
      if (baseCurrency !== "USD" || quoteCurrency !== "NGN") {
        throw new Error("fx_currency_pair_unsupported");
      }
      if (typeof fetchImpl !== "function") throw new Error("fx_fetch_unavailable");
      const response = await fetchImpl(FX_ENDPOINT, {
        method: "GET",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10000)
      });
      if (!response || !response.ok) throw new Error("fx_provider_unavailable");
      const data = await response.json();
      const rate = data?.rates?.NGN;
      const updatedAt = Number(data?.time_last_update_unix) * 1000;
      const currentTime = now().getTime();
      if (data?.result !== "success" || data?.base_code !== "USD" ||
          !Number.isFinite(rate) || rate <= 0 ||
          !Number.isFinite(updatedAt) || updatedAt > currentTime ||
          currentTime - updatedAt > MAX_RATE_AGE_MS) {
        throw new Error("fx_quote_invalid_or_stale");
      }
      return {
        baseCurrency: "USD",
        quoteCurrency: "NGN",
        rate: String(rate),
        source: FX_SOURCE,
        quotedAt: new Date(updatedAt).toISOString(),
        roundingRule: "half-up",
        policyVersion: FX_POLICY_VERSION
      };
    }
  };
}

module.exports = { createCheckoutPolicies, FX_ENDPOINT, FX_SOURCE, FX_POLICY_VERSION };
"use strict";

const FX_ENDPOINT = "https://open.er-api.com/v6/latest/USD";
const FX_SOURCE = "ExchangeRate-API Open Access";
const FX_POLICY_VERSION = "exchange-rate-api-open-access-daily-v1";
const MAX_RATE_AGE_MS = 36 * 60 * 60 * 1000;

function createCheckoutPolicies({ env = process.env, fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  const shippingVersion = String(env.NEXSORA_SHIPPING_POLICY_VERSION || "worldwide-free-delivery-v1");
  const taxVersion = String(env.NEXSORA_TAX_POLICY_VERSION || "zero-checkout-tax-v1");
  return {
    async quoteShipping() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: shippingVersion };
    },
    async quoteTax() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: taxVersion };
    },
    async quoteFx({ baseCurrency, quoteCurrency } = {}) {
      if (baseCurrency !== "USD" || quoteCurrency !== "NGN") {
        throw new Error("fx_currency_pair_unsupported");
      }
      if (typeof fetchImpl !== "function") throw new Error("fx_fetch_unavailable");
      const response = await fetchImpl(FX_ENDPOINT, {
        method: "GET",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10000)
      });
      if (!response || !response.ok) throw new Error("fx_provider_unavailable");
      const data = await response.json();
      const rate = data?.rates?.NGN;
      const updatedAt = Number(data?.time_last_update_unix) * 1000;
      const currentTime = now().getTime();
      if (data?.result !== "success" || data?.base_code !== "USD" ||
          !Number.isFinite(rate) || rate <= 0 ||
          !Number.isFinite(updatedAt) || updatedAt > currentTime ||
          currentTime - updatedAt > MAX_RATE_AGE_MS) {
        throw new Error("fx_quote_invalid_or_stale");
      }
      return {
        baseCurrency: "USD",
        quoteCurrency: "NGN",
        rate: String(rate),
        source: FX_SOURCE,
        quotedAt: new Date(updatedAt).toISOString(),
        roundingRule: "half-up",
        policyVersion: FX_POLICY_VERSION
      };
    }
  };
}

module.exports = { createCheckoutPolicies, FX_ENDPOINT, FX_SOURCE, FX_POLICY_VERSION };
"use strict";

const FX_ENDPOINT = "https://open.er-api.com/v6/latest/USD";
const FX_SOURCE = "ExchangeRate-API Open Access";
const FX_POLICY_VERSION = "exchange-rate-api-open-access-daily-v1";
const MAX_RATE_AGE_MS = 36 * 60 * 60 * 1000;

function createCheckoutPolicies({ env = process.env, fetchImpl = globalThis.fetch, now = () => new Date() } = {}) {
  const shippingVersion = String(env.NEXSORA_SHIPPING_POLICY_VERSION || "worldwide-free-delivery-v1");
  const taxVersion = String(env.NEXSORA_TAX_POLICY_VERSION || "zero-checkout-tax-v1");
  return {
    async quoteShipping() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: shippingVersion };
    },
    async quoteTax() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: taxVersion };
    },
    async quoteFx({ baseCurrency, quoteCurrency } = {}) {
      if (baseCurrency !== "USD" || quoteCurrency !== "NGN") {
        throw new Error("fx_currency_pair_unsupported");
      }
      if (typeof fetchImpl !== "function") throw new Error("fx_fetch_unavailable");
      const response = await fetchImpl(FX_ENDPOINT, {
        method: "GET",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10000)
      });
      if (!response || !response.ok) throw new Error("fx_provider_unavailable");
      const data = await response.json();
      const rate = data?.rates?.NGN;
      const updatedAt = Number(data?.time_last_update_unix) * 1000;
      const currentTime = now().getTime();
      if (data?.result !== "success" || data?.base_code !== "USD" ||
          !Number.isFinite(rate) || rate <= 0 ||
          !Number.isFinite(updatedAt) || updatedAt > currentTime ||
          currentTime - updatedAt > MAX_RATE_AGE_MS) {
        throw new Error("fx_quote_invalid_or_stale");
      }
      return {
        baseCurrency: "USD",
        quoteCurrency: "NGN",
        rate: String(rate),
        source: FX_SOURCE,
        quotedAt: new Date(updatedAt).toISOString(),
        roundingRule: "half-up",
        policyVersion: FX_POLICY_VERSION
      };
    }
  };
}

module.exports = { createCheckoutPolicies, FX_ENDPOINT, FX_SOURCE, FX_POLICY_VERSION };
