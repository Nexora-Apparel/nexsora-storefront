"use strict";

const { getProviderAvailability, getRecommendedProvider } = require("../payments/provider-config");
const { isOrderCreationEnabled, isCheckoutEnabled, isPreviewSandboxCheckoutEnabled } = require("../payments/preview-sandbox");

module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.query?.resource === "checkout-status") {
    const rawCountry = String(req.query?.country || "").trim().toUpperCase();
    const countryCode = /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : "";
    const providers = getProviderAvailability(process.env);
    const enabled = providers.some((provider) => provider.enabled);
    const orderCreationReady = isOrderCreationEnabled(process.env);
    const checkoutReady = isCheckoutEnabled(process.env);

    return res.status(200).json({
      enabled,
      orderCreationReady,
      checkoutReady,
      canSubmitOrder: enabled && orderCreationReady && checkoutReady,
      status: enabled ? "available" : "preparing",
      recommendedProvider: getRecommendedProvider(countryCode, providers),
      providers,
      message: enabled
        ? (isPreviewSandboxCheckoutEnabled(process.env)
          ? `Preview sandbox checkout is enabled for ${providers.filter((provider) => provider.enabled).map((provider) => `${provider.label} (${provider.currencies.join("/")})`).join(" and ")} Test Mode.`
          : "Choose an available payment provider to continue.")
        : "Checkout is being prepared. Payment remains disabled until provider approval, currency, pricing, delivery, tax, and verification checks are complete."
    });
  }

  return res.status(200).json({
    paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    ga4MeasurementId: process.env.GA4_MEASUREMENT_ID || "",
    currency: "USD"
  });
};
