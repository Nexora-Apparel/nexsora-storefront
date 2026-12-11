"use strict";

const { randomUUID } = require("node:crypto");
const { validateCheckoutCustomer } = require("./customer-input");
const { calculateAuthoritativeLines } = require("./order-pricing");
const { getProviderAvailability } = require("./provider-config");

function assertMinor(value, label) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) {
    throw new TypeError(label + " quote is invalid");
  }
  return value;
}

function convertMinorWithRate(amountMinor, rate) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) throw new TypeError("Invalid base amount");
  if (typeof rate !== "string" || !/^\d{1,8}(?:\.\d{1,10})?$/.test(rate)) {
    throw new TypeError("FX rate must be a positive decimal string");
  }
  const [whole, fraction = ""] = rate.split(".");
  if (BigInt(whole + fraction) <= 0n) throw new TypeError("FX rate must be a positive decimal value");
  const scale = 10n ** BigInt(fraction.length);
  const numerator = BigInt(whole + fraction) * BigInt(amountMinor);
  const rounded = (numerator + scale / 2n) / scale;
  if (rounded > 2147483647n) throw new RangeError("Converted amount exceeds supported limits");
  return Number(rounded);
}

function validatePolicyQuote(quote, label) {
  if (!quote || quote.eligible !== true) throw new Error(label + "_not_available");
  if (quote.currency !== "USD") throw new Error(label + "_currency_unsupported");
  if (typeof quote.policyVersion !== "string" || !quote.policyVersion.trim()) {
    throw new Error(label + "_policy_version_missing");
  }
  return assertMinor(quote.amountMinor, label);
}

function makeOrderNumber(now = new Date()) {
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  return "NX-" + date + "-" + randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
}

async function prepareCheckout({ body, env = process.env, repository, policies, now = () => new Date() }) {
  if (env.NEXSORA_ORDER_CREATION_READY !== "true") {
    throw new Error("order_creation_release_gate_closed");
  }
  if (!repository || typeof repository.getCatalogueRows !== "function" ||
      typeof repository.createPendingOrder !== "function") {
    throw new TypeError("Checkout repository is not configured");
  }
  if (!policies || typeof policies.quoteShipping !== "function" ||
      typeof policies.quoteTax !== "function") {
    throw new Error("shipping_or_tax_policy_not_configured");
  }

  const idempotencyKey = String(body?.idempotencyKey || "");
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(idempotencyKey)) {
    throw new TypeError("A valid checkout idempotency key is required");
  }

  const customer = validateCheckoutCustomer(body?.customer);
  const provider = String(body?.provider || "").toLowerCase();
  const currency = String(body?.currency || "").toUpperCase();
  const available = getProviderAvailability(env).find(item => item.id === provider);
  if (!available?.enabled || !available.currencies.includes(currency)) {
    throw new Error("selected_payment_method_unavailable");
  }

  const existing = await repository.findByIdempotencyKey?.(idempotencyKey);
  if (existing) return { replay: true, existing };

  const requestedItems = body?.items;
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 50) {
    throw new TypeError("Cart must contain between 1 and 50 lines");
  }
  const productIds = [...new Set(requestedItems.map(item => String(item?.productId || "")))];
  const catalogueRows = await repository.getCatalogueRows(productIds);
  const priced = calculateAuthoritativeLines(requestedItems, catalogueRows);

  const shipping = await policies.quoteShipping({
    customer,
    lines: priced.lines,
    subtotalUsdCents: priced.subtotalUsdCents
  });
  const shippingUsdCents = validatePolicyQuote(shipping, "shipping");
  const tax = await policies.quoteTax({
    customer,
    lines: priced.lines,
    subtotalUsdCents: priced.subtotalUsdCents,
    shippingUsdCents
  });
  const taxUsdCents = validatePolicyQuote(tax, "tax");

  const subtotalUsdCents = assertMinor(priced.subtotalUsdCents, "subtotal");
  const totalUsdCents = subtotalUsdCents + shippingUsdCents + taxUsdCents;
  assertMinor(totalUsdCents, "total");

  let fxSnapshot = null;
  let paymentSubtotalMinor = subtotalUsdCents;
  let paymentShippingMinor = shippingUsdCents;
  let paymentTaxMinor = taxUsdCents;
  if (currency === "NGN") {
    if (typeof policies.quoteFx !== "function") throw new Error("fx_policy_not_configured");
    const fx = await policies.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN", customer });
    if (!fx || fx.baseCurrency !== "USD" || fx.quoteCurrency !== "NGN" ||
        typeof fx.source !== "string" || !fx.source.trim() ||
        typeof fx.policyVersion !== "string" || !fx.policyVersion.trim() ||
        typeof fx.roundingRule !== "string" || fx.roundingRule !== "half-up" ||
        !Number.isFinite(Date.parse(fx.quotedAt))) {
      throw new Error("fx_quote_invalid");
    }
    paymentSubtotalMinor = convertMinorWithRate(subtotalUsdCents, fx.rate);
    paymentShippingMinor = convertMinorWithRate(shippingUsdCents, fx.rate);
    paymentTaxMinor = convertMinorWithRate(taxUsdCents, fx.rate);
    fxSnapshot = {
      rate: fx.rate,
      source: fx.source,
      quotedAt: new Date(fx.quotedAt).toISOString(),
      roundingRule: fx.roundingRule,
      policyVersion: fx.policyVersion
    };
  }
  const paymentTotalMinor = paymentSubtotalMinor + paymentShippingMinor + paymentTaxMinor;
  assertMinor(paymentTotalMinor, "payment_total");
  if (paymentTotalMinor <= 0) throw new Error("payment_total_must_be_positive");

  const timestamp = now();
  const order = {
    orderNumber: makeOrderNumber(timestamp),
    customer,
    lines: priced.lines,
    currency: "USD",
    subtotalUsdCents,
    shippingUsdCents,
    taxUsdCents,
    totalUsdCents,
    paymentCurrency: currency,
    paymentSubtotalMinor,
    paymentShippingMinor,
    paymentTaxMinor,
    paymentTotalMinor,
    fxSnapshot,
    shippingPolicyVersion: shipping.policyVersion,
    taxPolicyVersion: tax.policyVersion,
    provider,
    idempotencyKey,
    createdAt: timestamp.toISOString()
  };

  const persisted = await repository.createPendingOrder(order);
  if (!persisted || !persisted.orderId || !persisted.paymentAttemptId || !persisted.providerReference) {
    throw new Error("pending_order_persistence_failed");
  }
  return { replay: false, order: persisted, amountMinor: paymentTotalMinor, currency };
}

module.exports = { prepareCheckout, convertMinorWithRate, makeOrderNumber };
"use strict";

const { randomUUID } = require("node:crypto");
const { validateCheckoutCustomer } = require("./customer-input");
const { calculateAuthoritativeLines } = require("./order-pricing");
const { getProviderAvailability } = require("./provider-config");

function assertMinor(value, label) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 2147483647) {
    throw new TypeError(label + " quote is invalid");
  }
  return value;
}

function convertMinorWithRate(amountMinor, rate) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) throw new TypeError("Invalid base amount");
  if (typeof rate !== "string" || !/^\d{1,8}(?:\.\d{1,10})?$/.test(rate)) {
    throw new TypeError("FX rate must be a positive decimal string");
  }
  const [whole, fraction = ""] = rate.split(".");
  if (BigInt(whole + fraction) <= 0n) throw new TypeError("FX rate must be a positive decimal value");
  const scale = 10n ** BigInt(fraction.length);
  const numerator = BigInt(whole + fraction) * BigInt(amountMinor);
  const rounded = (numerator + scale / 2n) / scale;
  if (rounded > 2147483647n) throw new RangeError("Converted amount exceeds supported limits");
  return Number(rounded);
}

function validatePolicyQuote(quote, label) {
  if (!quote || quote.eligible !== true) throw new Error(label + "_not_available");
  if (quote.currency !== "USD") throw new Error(label + "_currency_unsupported");
  if (typeof quote.policyVersion !== "string" || !quote.policyVersion.trim()) {
    throw new Error(label + "_policy_version_missing");
  }
  return assertMinor(quote.amountMinor, label);
}

function makeOrderNumber(now = new Date()) {
  const date = now.toISOString().slice(0, 10).replace(/-/g, "");
  return "NX-" + date + "-" + randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
}

async function prepareCheckout({ body, env = process.env, repository, policies, now = () => new Date() }) {
  if (env.NEXSORA_ORDER_CREATION_READY !== "true") {
    throw new Error("order_creation_release_gate_closed");
  }
  if (!repository || typeof repository.getCatalogueRows !== "function" ||
      typeof repository.createPendingOrder !== "function") {
    throw new TypeError("Checkout repository is not configured");
  }
  if (!policies || typeof policies.quoteShipping !== "function" ||
      typeof policies.quoteTax !== "function") {
    throw new Error("shipping_or_tax_policy_not_configured");
  }

  const idempotencyKey = String(body?.idempotencyKey || "");
  if (!/^[A-Za-z0-9._:-]{16,128}$/.test(idempotencyKey)) {
    throw new TypeError("A valid checkout idempotency key is required");
  }

  const customer = validateCheckoutCustomer(body?.customer);
  const provider = String(body?.provider || "").toLowerCase();
  const currency = String(body?.currency || "").toUpperCase();
  const available = getProviderAvailability(env).find(item => item.id === provider);
  if (!available?.enabled || !available.currencies.includes(currency)) {
    throw new Error("selected_payment_method_unavailable");
  }

  const existing = await repository.findByIdempotencyKey?.(idempotencyKey);
  if (existing) return { replay: true, existing };

  const requestedItems = body?.items;
  if (!Array.isArray(requestedItems) || requestedItems.length < 1 || requestedItems.length > 50) {
    throw new TypeError("Cart must contain between 1 and 50 lines");
  }
  const productIds = [...new Set(requestedItems.map(item => String(item?.productId || "")))];
  const catalogueRows = await repository.getCatalogueRows(productIds);
  const priced = calculateAuthoritativeLines(requestedItems, catalogueRows);

  const shipping = await policies.quoteShipping({
    customer,
    lines: priced.lines,
    subtotalUsdCents: priced.subtotalUsdCents
  });
  const shippingUsdCents = validatePolicyQuote(shipping, "shipping");
  const tax = await policies.quoteTax({
    customer,
    lines: priced.lines,
    subtotalUsdCents: priced.subtotalUsdCents,
    shippingUsdCents
  });
  const taxUsdCents = validatePolicyQuote(tax, "tax");

  const subtotalUsdCents = assertMinor(priced.subtotalUsdCents, "subtotal");
  const totalUsdCents = subtotalUsdCents + shippingUsdCents + taxUsdCents;
  assertMinor(totalUsdCents, "total");

  let fxSnapshot = null;
  let paymentSubtotalMinor = subtotalUsdCents;
  let paymentShippingMinor = shippingUsdCents;
  let paymentTaxMinor = taxUsdCents;
  if (currency === "NGN") {
    if (typeof policies.quoteFx !== "function") throw new Error("fx_policy_not_configured");
    const fx = await policies.quoteFx({ baseCurrency: "USD", quoteCurrency: "NGN", customer });
    if (!fx || fx.baseCurrency !== "USD" || fx.quoteCurrency !== "NGN" ||
        typeof fx.source !== "string" || !fx.source.trim() ||
        typeof fx.policyVersion !== "string" || !fx.policyVersion.trim() ||
        typeof fx.roundingRule !== "string" || fx.roundingRule !== "half-up" ||
        !Number.isFinite(Date.parse(fx.quotedAt))) {
      throw new Error("fx_quote_invalid");
    }
    paymentSubtotalMinor = convertMinorWithRate(subtotalUsdCents, fx.rate);
    paymentShippingMinor = convertMinorWithRate(shippingUsdCents, fx.rate);
    paymentTaxMinor = convertMinorWithRate(taxUsdCents, fx.rate);
    fxSnapshot = {
      rate: fx.rate,
      source: fx.source,
      quotedAt: new Date(fx.quotedAt).toISOString(),
      roundingRule: fx.roundingRule,
      policyVersion: fx.policyVersion
    };
  }
  const paymentTotalMinor = paymentSubtotalMinor + paymentShippingMinor + paymentTaxMinor;
  assertMinor(paymentTotalMinor, "payment_total");
  if (paymentTotalMinor <= 0) throw new Error("payment_total_must_be_positive");

  const timestamp = now();
  const order = {
    orderNumber: makeOrderNumber(timestamp),
    customer,
    lines: priced.lines,
    currency: "USD",
    subtotalUsdCents,
    shippingUsdCents,
    taxUsdCents,
    totalUsdCents,
    paymentCurrency: currency,
    paymentSubtotalMinor,
    paymentShippingMinor,
    paymentTaxMinor,
    paymentTotalMinor,
    fxSnapshot,
    shippingPolicyVersion: shipping.policyVersion,
    taxPolicyVersion: tax.policyVersion,
    provider,
    idempotencyKey,
    createdAt: timestamp.toISOString()
  };

  const persisted = await repository.createPendingOrder(order);
  if (!persisted || !persisted.orderId || !persisted.paymentAttemptId || !persisted.providerReference) {
    throw new Error("pending_order_persistence_failed");
  }
  return { replay: false, order: persisted, amountMinor: paymentTotalMinor, currency };
}

module.exports = { prepareCheckout, convertMinorWithRate, makeOrderNumber };
