"use strict";

const PROVIDERS = Object.freeze({
  paystack: {
    id: "paystack",
    label: "Paystack",
    secretEnv: "PAYSTACK_SECRET_KEY",
    currencyFlags: { NGN: "PAYSTACK_NGN_ENABLED", USD: "PAYSTACK_USD_ENABLED" }
  },
  flutterwave: {
    id: "flutterwave",
    label: "Flutterwave",
    secretEnv: "FLW_SECRET_KEY",
    currencyFlags: { NGN: "FLUTTERWAVE_NGN_ENABLED", USD: "FLUTTERWAVE_USD_ENABLED" }
  }
});

function isEnabled(value) {
  return value === "true";
}

function getProviderAvailability(env = process.env) {
  const releaseReady = isEnabled(env.NEXSORA_CHECKOUT_READY);

  return Object.values(PROVIDERS).map((provider) => {
    const credentialsPresent = Boolean(String(env[provider.secretEnv] || "").trim());
    const currencies = Object.entries(provider.currencyFlags)
      .filter(([, flag]) => isEnabled(env[flag]))
      .map(([currency]) => currency);
    const enabled = releaseReady && credentialsPresent && currencies.length > 0;

    return {
      id: provider.id,
      label: provider.label,
      enabled,
      currencies: enabled ? currencies : [],
      status: enabled ? "available" : "preparing"
    };
  });
}

function getRecommendedProvider(countryCode, providers) {
  const country = String(countryCode || "").trim().toUpperCase();
  const preferred = country === "NG" ? "paystack" : "flutterwave";
  const available = providers.filter((provider) => provider.enabled);
  if (available.some((provider) => provider.id === preferred)) return preferred;
  if (available.some((provider) => provider.id === "paystack")) return "paystack";
  if (available.some((provider) => provider.id === "flutterwave")) return "flutterwave";
  return null;
}

module.exports = { getProviderAvailability, getRecommendedProvider };
