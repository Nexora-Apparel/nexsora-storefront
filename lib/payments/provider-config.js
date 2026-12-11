"use strict";

const PROVIDERS = Object.freeze({
  paystack: {
    id: "paystack",
    label: "Paystack",
    secretEnv: "PAYSTACK_SECRET_KEY",
    currencyFlags: { NGN: "PAYSTACK_NGN_ENABLED" },
    defaultCurrency: "NGN"
  },
  flutterwave: {
    id: "flutterwave",
    label: "Flutterwave",
    secretEnv: "FLW_SECRET_KEY",
    currencyFlags: {
      USD: "FLUTTERWAVE_USD_ENABLED",
      NGN: "FLUTTERWAVE_NGN_ENABLED"
    },
    defaultCurrency: "USD"
  }
});

function isEnabled(value) {
  return value === "true";
}

function getProviderAvailability(env = process.env) {
  const releaseReady = isEnabled(env.NEXSORA_CHECKOUT_READY);

  return Object.values(PROVIDERS).map((provider) => {
    const credentialsPresent = Boolean(String(env[provider.secretEnv] || "").trim());
    const configuredCurrencies = Object.entries(provider.currencyFlags)
      .filter(([, flag]) => isEnabled(env[flag]))
      .map(([currency]) => currency);
    const currencies = provider.id === "flutterwave"
      ? ["USD", "NGN"].filter((currency) => configuredCurrencies.includes(currency))
      : ["NGN"].filter((currency) => configuredCurrencies.includes(currency));
    const enabled = releaseReady && credentialsPresent && currencies.length > 0;
    const defaultCurrency = currencies.includes(provider.defaultCurrency)
      ? provider.defaultCurrency
      : (currencies[0] || null);

    return {
      id: provider.id,
      label: provider.label,
      enabled,
      currencies: enabled ? currencies : [],
      defaultCurrency: enabled ? defaultCurrency : null,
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
"use strict";

const PROVIDERS = Object.freeze({
  paystack: {
    id: "paystack",
    label: "Paystack",
    secretEnv: "PAYSTACK_SECRET_KEY",
    currencyFlags: { NGN: "PAYSTACK_NGN_ENABLED" },
    defaultCurrency: "NGN"
  },
  flutterwave: {
    id: "flutterwave",
    label: "Flutterwave",
    secretEnv: "FLW_SECRET_KEY",
    currencyFlags: {
      USD: "FLUTTERWAVE_USD_ENABLED",
      NGN: "FLUTTERWAVE_NGN_ENABLED"
    },
    defaultCurrency: "USD"
  }
});

function isEnabled(value) {
  return value === "true";
}

function getProviderAvailability(env = process.env) {
  const releaseReady = isEnabled(env.NEXSORA_CHECKOUT_READY);

  return Object.values(PROVIDERS).map((provider) => {
    const credentialsPresent = Boolean(String(env[provider.secretEnv] || "").trim());
    const configuredCurrencies = Object.entries(provider.currencyFlags)
      .filter(([, flag]) => isEnabled(env[flag]))
      .map(([currency]) => currency);
    const currencies = provider.id === "flutterwave"
      ? ["USD", "NGN"].filter((currency) => configuredCurrencies.includes(currency))
      : ["NGN"].filter((currency) => configuredCurrencies.includes(currency));
    const enabled = releaseReady && credentialsPresent && currencies.length > 0;
    const defaultCurrency = currencies.includes(provider.defaultCurrency)
      ? provider.defaultCurrency
      : (currencies[0] || null);

    return {
      id: provider.id,
      label: provider.label,
      enabled,
      currencies: enabled ? currencies : [],
      defaultCurrency: enabled ? defaultCurrency : null,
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
