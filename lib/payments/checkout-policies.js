"use strict";

function createCheckoutPolicies({ env = process.env } = {}) {
  const shippingVersion = String(env.NEXSORA_SHIPPING_POLICY_VERSION || "worldwide-free-delivery-v1");
  const taxVersion = String(env.NEXSORA_TAX_POLICY_VERSION || "zero-checkout-tax-v1");
  return {
    async quoteShipping() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: shippingVersion };
    },
    async quoteTax() {
      return { eligible: true, amountMinor: 0, currency: "USD", policyVersion: taxVersion };
    }
  };
}

module.exports = { createCheckoutPolicies };
