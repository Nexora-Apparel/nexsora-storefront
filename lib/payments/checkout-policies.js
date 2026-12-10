"use strict";

function parseCountryAllowlist(value) {
  return new Set(String(value || "").split(",").map(x => x.trim().toUpperCase()).filter(x => /^[A-Z]{2}$/.test(x)));
}

function parseTaxRules(value) {
  if (!value) return {};
  let parsed;
  try { parsed = JSON.parse(value); } catch { throw new Error("tax_policy_configuration_invalid"); }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("tax_policy_configuration_invalid");
  for (const [country, rule] of Object.entries(parsed)) {
    if (!/^[A-Z]{2}$/.test(country) || !rule || !Number.isSafeInteger(rule.rateBps) ||
        rule.rateBps < 0 || rule.rateBps > 100000 ||
        typeof rule.appliesToShipping !== "boolean" ||
        typeof rule.policyVersion !== "string" || !rule.policyVersion.trim()) {
      throw new Error("tax_policy_configuration_invalid");
    }
  }
  return parsed;
}

function roundHalfUp(numerator, denominator = 10000n) {
  return (numerator + denominator / 2n) / denominator;
}

function createCheckoutPolicies({ env = process.env, fetchImpl = fetch, now = () => Date.now() } = {}) {
  return {
    async quoteShipping({ customer, lines }) {
      const countries = parseCountryAllowlist(env.NEXSORA_SHIPPING_COUNTRIES);
      const country = customer?.shippingAddress?.countryCode;
      if (!countries.has(country)) return { eligible: false, reason: "destination_not_enabled" };
      if (!Array.isArray(lines) || lines.length === 0 ||
          lines.some(line => !line.shippingVerifiedAt)) {
        return { eligible: false, reason: "product_shipping_not_verified" };
      }
      return {
        eligible: true,
        amountMinor: 0,
        currency: "USD",
        policyVersion: env.NEXSORA_SHIPPING_POLICY_VERSION || "free-shipping-verified-products-v1"
      };
    },

    async quoteTax({ customer, subtotalUsdCents, shippingUsdCents }) {
      const rules = parseTaxRules(env.NEXSORA_TAX_RULES_JSON);
      const country = customer?.shippingAddress?.countryCode;
      const rule = rules[country];
      if (!rule) return { eligible: false, reason: "tax_rule_not_configured" };
      const taxable = BigInt(subtotalUsdCents) +
        (rule.appliesToShipping ? BigInt(shippingUsdCents) : 0n);
      const amount = roundHalfUp(taxable * BigInt(rule.rateBps));
      if (amount > 2147483647n) throw new RangeError("tax_amount_exceeds_supported_limits");
      return {
        eligible: true,
        amountMinor: Number(amount),
        currency: "USD",
        policyVersion: rule.policyVersion
      };
    },

    async quoteFx({ baseCurrency, quoteCurrency }) {
      const endpoint = String(env.NEXSORA_FX_API_URL || "");
      let url;
      try { url = new URL(endpoint); } catch { throw new Error("fx_policy_not_configured"); }
      if (url.protocol !== "https:") throw new Error("fx_policy_not_configured");
      const response = await fetchImpl(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
          ...(env.NEXSORA_FX_API_KEY ? { Authorization: "Bearer " + env.NEXSORA_FX_API_KEY } : {})
        },
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) throw new Error("fx_provider_unavailable");
      const data = await response.json();
      const quotedAt = Date.parse(data?.timestamp);
      const rate = typeof data?.rate === "number" ? String(data.rate) : data?.rate;
      const maxAgeSeconds = Number(env.NEXSORA_FX_MAX_AGE_SECONDS || 900);
      const ageSeconds = (now() - quotedAt) / 1000;
      if (data?.base !== baseCurrency || data?.quote !== quoteCurrency ||
          typeof rate !== "string" || !/^\d{1,8}(?:\.\d{1,10})?$/.test(rate) ||
          !Number.isFinite(quotedAt) || !Number.isFinite(maxAgeSeconds) ||
          maxAgeSeconds < 30 || maxAgeSeconds > 86400 ||
          ageSeconds < -60 || ageSeconds > maxAgeSeconds ||
          typeof (data?.source || env.NEXSORA_FX_SOURCE) !== "string" ||
          !(data?.source || env.NEXSORA_FX_SOURCE) ||
          typeof env.NEXSORA_FX_POLICY_VERSION !== "string" || !env.NEXSORA_FX_POLICY_VERSION.trim()) {
        throw new Error("fx_quote_invalid_or_stale");
      }
      return {
        baseCurrency,
        quoteCurrency,
        rate,
        source: data.source || env.NEXSORA_FX_SOURCE,
        quotedAt: new Date(quotedAt).toISOString(),
        roundingRule: "half-up",
        policyVersion: env.NEXSORA_FX_POLICY_VERSION
      };
    }
  };
}

module.exports = { createCheckoutPolicies, parseCountryAllowlist, parseTaxRules };
