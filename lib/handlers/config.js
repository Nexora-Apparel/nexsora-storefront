"use strict";

const { getProviderAvailability, getRecommendedProvider } = require("../payments/provider-config");
const { createCheckoutPolicies } = require("../payments/checkout-policies");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.query?.resource === "checkout-status") {
    const rawCountry = String(req.query?.country || "").trim().toUpperCase();
    const countryCode = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : "";
    const providers = getProviderAvailability(process.env);
    const enabled = providers.some((provider) => provider.enabled);
    const orderCreationReady = process.env.NEXSORA_ORDER_CREATION_READY === "true";
    const checkoutReady = process.env.NEXSORA_CHECKOUT_READY === "true";
    let fxQuote = null;
    if (countryCode === "NG" && providers.some(provider => provider.id === "paystack" && provider.enabled)) {
      try {
        fxQuote = await createCheckoutPolicies().quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN" });
      } catch {
        fxQuote = null;
      }
    }

    return res.status(200).json({
      enabled,
      orderCreationReady,
      checkoutReady,
      canSubmitOrder: enabled && orderCreationReady && checkoutReady,
      status: enabled ? "available" : "preparing",
      recommendedProvider: getRecommendedProvider(countryCode, providers),
      providers,
      paypalEnabled: process.env.FLUTTERWAVE_PAYPAL_ENABLED === "true" &&
        providers.some(provider => provider.id === "flutterwave" && provider.enabled &&
          provider.currencies.includes("USD")),
      fxRate: fxQuote?.rate || null,
      fxQuotedAt: fxQuote?.quotedAt || null,
      fxSource: fxQuote?.source || null,
      fxQuoteAvailable: Boolean(fxQuote),
      message: enabled
        ? "Choose an available payment provider to continue."
        : "Checkout is being prepared. Payment remains disabled until provider approval, currency, pricing, delivery, tax, and verification checks are complete."
    });
  }

  return res.status(200).json({
    paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    ga4MeasurementId: process.env.GA4_MEASUREMENT_ID || "",
    currency: "USD"
  });
};
