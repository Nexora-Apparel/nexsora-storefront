"use strict";

const { createHmac, timingSafeEqual, randomUUID } = require("node:crypto");


const flutterwaveV4TokenCache = new Map();

async function getFlutterwaveV4AccessToken(env = process.env) {
  const clientId = env.FLW_V4_CLIENT_ID;
  const clientSecret = env.FLW_V4_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("Flutterwave v4 credentials are not configured");
  const cacheKey = clientId;
  const cached = flutterwaveV4TokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now() + 60000) return cached.token;

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: "client_credentials"
  });
  const response = await fetch("https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: body.toString(),
    signal: AbortSignal.timeout(15000)
  });
  let payload;
  try { payload = await response.json(); } catch { throw new Error("Flutterwave v4 authentication returned invalid JSON"); }
  if (!response.ok || typeof payload?.access_token !== "string" ||
      !Number.isFinite(Number(payload?.expires_in)) || Number(payload.expires_in) <= 0) {
    throw new Error("Flutterwave v4 authentication failed");
  }
  flutterwaveV4TokenCache.set(cacheKey, {
    token: payload.access_token,
    expiresAt: Date.now() + Number(payload.expires_in) * 1000
  });
  return payload.access_token;
}

async function flutterwaveV4Request(path, token) {
  const response = await fetch("https://developersandbox-api.flutterwave.com" + path, {
    method: "GET",
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/json",
      "X-Trace-Id": randomUUID()
    },
    signal: AbortSignal.timeout(15000)
  });
  let payload;
  try { payload = await response.json(); } catch { throw new Error("Flutterwave v4 returned invalid JSON"); }
  if (!response.ok || payload?.status === "failed") throw new Error("Flutterwave v4 request failed");
  return payload;
}

const PROVIDER_CURRENCY = Object.freeze({
  paystack: new Set(["NGN"]),
  flutterwave: new Set(["USD", "NGN"])
});

function assertAmount(amountMinor) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0) {
    throw new TypeError("amountMinor must be a positive safe integer");
  }
}

function assertEmail(email) {
  if (typeof email !== "string" || email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new TypeError("A valid customer email is required");
  }
}

function assertHttpsUrl(value, label) {
  let parsed;
  try { parsed = new URL(value); } catch { throw new TypeError(label + " must be an absolute HTTPS URL"); }
  if (parsed.protocol !== "https:") throw new TypeError(label + " must use HTTPS");
  return parsed.toString();
}

function assertCurrency(provider, currency) {
  if (!PROVIDER_CURRENCY[provider]?.has(currency)) {
    throw new TypeError("Unsupported currency for " + provider);
  }
}

function getPaystackSecret(env = process.env) {
  const keyName = env.PAYSTACK_USE_LIVE_KEY === "true"
    ? "PAYSTACK_LIVE_SECRET_KEY"
    : "PAYSTACK_SECRET_KEY";
  const value = env[keyName];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function getFlutterwaveSecret(env = process.env) {
  const keyName = env.FLW_USE_LIVE_KEY === "true" ? "FLW_LIVE_SECRET_KEY" : "FLW_SECRET_KEY";
  const value = env[keyName];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function getFlutterwaveWebhookSecretHash(env = process.env) {
  const keyName = env.FLW_USE_LIVE_KEY === "true" ? "FLW_LIVE_WEBHOOK_SECRET_HASH" : "FLW_WEBHOOK_SECRET_HASH";
  const value = env[keyName];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function assertProviderEnabled(provider, currency, env) {
  if (env.NEXSORA_CHECKOUT_READY !== "true") throw new Error("Checkout release gate is closed");
  const flags = {
    paystack: { NGN: "PAYSTACK_NGN_ENABLED" },
    flutterwave: { USD: "FLUTTERWAVE_USD_ENABLED", NGN: "FLUTTERWAVE_NGN_ENABLED" }
  };
  const secret = provider === "paystack" ? getPaystackSecret(env) : getFlutterwaveSecret(env);
  if (!secret) throw new Error("Payment provider credentials are not configured");
  if (env[flags[provider]?.[currency]] !== "true") throw new Error("Selected payment currency is not enabled");
}

async function providerRequest(url, secret, body, provider = "payment_provider") {
  let response;
  try {
    response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + secret,
        Accept: "application/json",
        ...(body ? { "Content-Type": "application/json" } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(15000)
    });
  } catch (cause) {
    const error = new Error("Payment provider transport failed");
    error.code = cause?.name === "TimeoutError" || cause?.name === "AbortError"
      ? "PROVIDER_TIMEOUT" : "PROVIDER_NETWORK_ERROR";
    error.cause = cause;
    throw error;
  }
  let payload;
  try { payload = await response.json(); } catch {
    const error = new Error("Payment provider returned invalid JSON");
    error.code = "PROVIDER_INVALID_JSON";
    error.httpStatus = response.status;
    throw error;
  }
  if (!response.ok || payload?.status === false || payload?.status === "error") {
    const providerMessage = String(payload?.message || payload?.data?.message || payload?.error?.message || "");
    const message = providerMessage.toLowerCase();
    let providerErrorCategory = "unclassified_rejection";
    if (response.status === 401 || response.status === 403 || /unauthori[sz]ed|invalid (?:api )?key|authentication|credential/.test(message)) {
      providerErrorCategory = "authentication_rejected";
    } else if (/transaction reference already exist|reference already exists|duplicate (?:transaction )?reference/i.test(providerMessage)) {
      providerErrorCategory = "duplicate_reference";
    } else if (/redirect_url|callback url|redirect url/.test(message)) {
      providerErrorCategory = "callback_url_rejected";
    } else if (/customer|email|phone number/.test(message)) {
      providerErrorCategory = "customer_details_rejected";
    } else if (/merchant|settlement|account (?:is )?(?:inactive|disabled|not enabled)|not enabled for|currency (?:is )?not enabled/.test(message)) {
      providerErrorCategory = "merchant_configuration_rejected";
    } else if (/amount|currency|minimum charge|maximum charge/.test(message)) {
      providerErrorCategory = "amount_or_currency_rejected";
    } else if (/tx_ref|transaction reference|reference format/.test(message)) {
      providerErrorCategory = "transaction_reference_rejected";
    } else if (response.status === 429) {
      providerErrorCategory = "rate_limited";
    } else if (response.status >= 500) {
      providerErrorCategory = "provider_server_error";
    } else if (response.status === 400 || response.status === 422) {
      providerErrorCategory = "request_validation_rejected";
    }
    if (providerErrorCategory === "duplicate_reference") {
      const error = new Error("Payment provider rejected a duplicate transaction reference");
      error.code = "DUPLICATE_PROVIDER_REFERENCE";
      error.httpStatus = response.status;
      error.providerErrorCategory = providerErrorCategory;
      throw error;
    }
    const error = new Error("Payment provider request failed");
    error.code = response.status === 401 || response.status === 403
      ? "PROVIDER_AUTH_REJECTED"
      : !response.ok ? "PROVIDER_HTTP_ERROR" : "PROVIDER_REJECTED";
    error.httpStatus = response.status;
    error.providerStatus = typeof payload?.status === "string" ? payload.status.slice(0, 24) : null;
    error.providerErrorCategory = providerErrorCategory;
    const sanitizeProviderText = value => String(value || "")
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
      .replace(/https?:\/\/\S+/gi, "[url]")
      .replace(/\b(?:nxf|nxp)[-_][a-z0-9-]+\b/gi, "[reference]")
      .replace(/\b\d{6,}\b/g, "[number]")
      .replace(/\s+/g, " ").trim().slice(0, 180);
    error.providerMessage = sanitizeProviderText(providerMessage);
    if (provider === "flutterwave" && body && typeof body === "object") {
      error.providerRequestShape = {
        topLevelFields: Object.keys(body).sort(),
        amountType: typeof body.amount,
        amountFormatValid: typeof body.amount === "string" && /^(0|[1-9]\d{0,8})\.\d{2}$/.test(body.amount),
        currency: typeof body.currency === "string" ? body.currency : null,
        referenceLength: typeof body.tx_ref === "string" ? body.tx_ref.length : 0,
        redirectUrlHttps: typeof body.redirect_url === "string" && body.redirect_url.startsWith("https://"),
        customerFields: body.customer && typeof body.customer === "object" ? Object.keys(body.customer).sort() : [],
        customerEmailPresent: typeof body.customer?.email === "string" && body.customer.email.length > 0,
        customizationsFields: body.customizations && typeof body.customizations === "object" ? Object.keys(body.customizations).sort() : []
      };
      const errors = Array.isArray(payload?.errors) ? payload.errors : Array.isArray(payload?.data?.errors) ? payload.data.errors : [];
      error.providerValidation = errors.slice(0, 5).map(item => ({
        field: typeof item?.field === "string" ? item.field.slice(0, 64) : typeof item?.param === "string" ? item.param.slice(0, 64) : null,
        message: sanitizeProviderText(item?.message || item?.detail || item?.description)
      }));
    }
    throw error;
  }
  return payload;
}

function parseMajorAmountToMinor(value) {
  const text = String(value ?? "");
  const match = text.match(/^(0|[1-9]\d{0,8})(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] || "").padEnd(2, "0") || "0");
  const minor = whole * 100n + fraction;
  return minor <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(minor) : null;
}

function makeReference(prefix) {
  return prefix + "_" + randomUUID().replace(/-/g, "");
}

async function initializePayment({ provider, currency, amountMinor, email, customerName, customerPhone, reference, callbackUrl, paymentOptions, metadata = {} }, env = process.env) {
  assertAmount(amountMinor);
  assertEmail(email);
  assertCurrency(provider, currency);
  assertProviderEnabled(provider, currency, env);
  if (provider === "flutterwave" && env.FLW_API_VERSION === "v4") {
    throw new Error("Flutterwave v4 checkout initiation is not implemented; keep v3 Standard enabled");
  }
  const redirectUrl = assertHttpsUrl(callbackUrl, "callbackUrl");
  if (paymentOptions !== undefined &&
      (provider !== "flutterwave" || currency !== "USD" ||
       !["paypal", "paypal,card,googlepay", "card, googlepay"].includes(paymentOptions))) {
    throw new TypeError("Unsupported Flutterwave payment options");
  }
  const secret = provider === "paystack" ? getPaystackSecret(env) : getFlutterwaveSecret(env);
  const txReference = reference || makeReference(provider === "paystack" ? "nxp-" : "nxf-");
  if (!/^[a-zA-Z0-9.=\-]{8,100}$/.test(txReference)) throw new TypeError("Invalid provider reference");

  if (provider === "paystack") {
    const payload = await providerRequest("https://api.paystack.co/transaction/initialize", secret, {
      email, amount: String(amountMinor), currency: "NGN", reference: txReference,
      callback_url: redirectUrl, metadata
    });
    const url = payload?.data?.authorization_url;
    if (payload?.status !== true || typeof url !== "string") throw new Error("Paystack did not return a checkout URL");
    assertHttpsUrl(url, "Paystack checkout URL");
    return { provider, reference: txReference, checkoutUrl: url };
  }

  const amount = (amountMinor / 100).toFixed(2);
  const payload = await providerRequest("https://api.flutterwave.com/v3/payments", secret, {
    tx_ref: txReference, amount, currency, redirect_url: redirectUrl,
    ...(paymentOptions ? { payment_options: paymentOptions } : {}),
    session_duration: 15,
    customer: {
      email,
      ...(typeof customerName === "string" && customerName.trim() ? { name: customerName.trim().slice(0, 120) } : {}),
      ...(typeof customerPhone === "string" && customerPhone.trim() ? { phone_number: customerPhone.trim().slice(0, 32) } : {})
    }, meta: metadata,
    customizations: { title: "NEXSORA", description: "NEXSORA order payment" }
  }, "flutterwave");
  const url = payload?.data?.link;
  if (payload?.status !== "success" || typeof url !== "string") { const error = new Error("Flutterwave did not return a checkout URL"); error.code = "FLW_CHECKOUT_URL_MISSING"; throw error; }
  assertHttpsUrl(url, "Flutterwave checkout URL");
  return { provider, reference: txReference, checkoutUrl: url };
}

async function initializeFlutterwaveLiveTestPayment({ amountMinor, email, reference, callbackUrl }, env = process.env) {
  if (env.NEXSORA_FLW_LIVE_TEST_LANE_ENABLED !== "true") throw new Error("Flutterwave live test lane is disabled");
  if (env.FLW_USE_LIVE_KEY !== "true") { const error = new Error("Flutterwave live mode is not enabled"); error.code = "FLW_LIVE_MODE_DISABLED"; throw error; }
  if (!getFlutterwaveSecret(env)) { const error = new Error("Flutterwave live secret is missing"); error.code = "FLW_LIVE_SECRET_MISSING"; throw error; }
  if (env.FLW_API_VERSION === "v4") throw new Error("Flutterwave live test lane currently requires v3 Standard");
  if (env.NEXSORA_CHECKOUT_READY === "true" || env.NEXSORA_ORDER_CREATION_READY === "true") {
    throw new Error("Isolated test lane is unavailable while normal checkout is enabled");
  }
  if (amountMinor !== 10) throw new TypeError("Live test amount must be exactly USD 0.10");
  const scopedEnv = { ...env, NEXSORA_CHECKOUT_READY: "true", FLUTTERWAVE_USD_ENABLED: "true" };
  return initializePayment({
    provider: "flutterwave", currency: "USD", amountMinor, email, reference, callbackUrl,
    metadata: { purpose: "isolated_live_payment_verification", test_only: true }
  }, scopedEnv);
}

async function verifyFlutterwaveTransactionByReference(reference, env = process.env) {
  if (typeof reference !== "string" || !/^[a-zA-Z0-9.=\-]{8,100}$/.test(reference)) {
    throw new TypeError("Invalid Flutterwave transaction reference");
  }
  const secret = getFlutterwaveSecret(env);
  if (!secret) {
    const error = new Error("Flutterwave Live secret is missing");
    error.code = "FLW_LIVE_SECRET_MISSING";
    throw error;
  }
  if (env.FLW_API_VERSION === "v4") {
    const error = new Error("Reference lookup requires Flutterwave v3");
    error.code = "FLW_V3_REQUIRED";
    throw error;
  }
  const query = new URLSearchParams({ tx_ref: reference });
  let response;
  try {
    response = await fetch("https://api.flutterwave.com/v3/transactions/verify_by_reference?" + query.toString(), {
      method: "GET",
      headers: { Authorization: "Bearer " + secret, Accept: "application/json" },
      signal: AbortSignal.timeout(15000)
    });
  } catch (cause) {
    const error = new Error("Flutterwave reference lookup transport failed");
    error.code = cause?.name === "TimeoutError" || cause?.name === "AbortError"
      ? "PROVIDER_TIMEOUT" : "PROVIDER_NETWORK_ERROR";
    throw error;
  }
  let payload;
  try { payload = await response.json(); } catch {
    const error = new Error("Flutterwave reference lookup returned invalid JSON");
    error.code = "PROVIDER_INVALID_JSON";
    error.httpStatus = response.status;
    throw error;
  }
  const message = String(payload?.message || "").toLowerCase();
  if (response.status === 404 || /not found|no transaction|does not exist/.test(message)) {
    return { found: false, status: "not_found" };
  }
  if (!response.ok || payload?.status !== "success" || !payload?.data) {
    const error = new Error("Flutterwave reference lookup failed");
    error.code = response.status === 401 || response.status === 403
      ? "PROVIDER_AUTH_REJECTED"
      : !response.ok ? "PROVIDER_HTTP_ERROR" : "PROVIDER_REJECTED";
    error.httpStatus = response.status;
    throw error;
  }
  const data = payload.data;
  const txReference = typeof data.tx_ref === "string" ? data.tx_ref : null;
  const amountMinor = parseMajorAmountToMinor(data.amount);
  return {
    found: true,
    referenceMatches: txReference === reference,
    status: typeof data.status === "string" ? data.status.slice(0, 32) : "unknown",
    amountMinor,
    currency: typeof data.currency === "string" ? data.currency.slice(0, 3) : null,
    transactionId: /^\d{1,30}$/.test(String(data.id ?? "")) ? String(data.id) : null
  };
}

async function verifyPayment({ provider, reference, transactionId, expectedAmountMinor, expectedCurrency }, env = process.env) {
  assertAmount(expectedAmountMinor);
  assertCurrency(provider, expectedCurrency);
  const flutterwaveV4 = provider === "flutterwave" && env.FLW_API_VERSION === "v4";
  const secret = provider === "paystack" ? getPaystackSecret(env) : getFlutterwaveSecret(env);
  if (!flutterwaveV4 && !secret) throw new Error("Payment provider credentials are not configured");
  let payload;
  if (provider === "paystack") {
    if (!reference || !/^[a-zA-Z0-9.=\-]{8,100}$/.test(reference)) throw new TypeError("Invalid provider reference");
    payload = await providerRequest("https://api.paystack.co/transaction/verify/" + encodeURIComponent(reference), secret);
    const data = payload?.data;
    return {
      verified: payload?.status === true && data?.status === "success" &&
        data?.reference === reference && data?.currency === expectedCurrency &&
        Number(data?.amount) === expectedAmountMinor,
      providerTransactionId: data?.id == null ? null : String(data.id),
      status: data?.status || "unknown"
    };
  }
  if (flutterwaveV4) {
    if (!isValidFlutterwaveV4ChargeId(String(transactionId || ""))) {
      throw new TypeError("A valid Flutterwave v4 charge ID is required");
    }
    const token = await getFlutterwaveV4AccessToken(env);
    payload = await flutterwaveV4Request("/charges/" + encodeURIComponent(String(transactionId)), token);
    const data = payload?.data;
    const paidAmountMinor = parseMajorAmountToMinor(data?.amount);
    return {
      verified: payload?.status === "success" && data?.status === "succeeded" &&
        String(data?.id) === String(transactionId) && data?.reference === reference &&
        data?.currency === expectedCurrency && paidAmountMinor === expectedAmountMinor,
      providerTransactionId: data?.id == null ? null : String(data.id),
      status: data?.status || "unknown"
    };
  }
  let resolvedTransactionId = String(transactionId || "");
  if (!/^\d{1,30}$/.test(resolvedTransactionId)) {
    const lookup = await verifyFlutterwaveTransactionByReference(reference, env);
    if (!lookup.found) return { verified: false, status: lookup.status || "not_found", transactionDetailsMatch: false };
    if (lookup.referenceMatches !== true || lookup.amountMinor !== expectedAmountMinor ||
        lookup.currency !== expectedCurrency || !/^\d{1,30}$/.test(String(lookup.transactionId || ""))) {
      return { verified: false, status: lookup.status || "unknown", transactionDetailsMatch: false };
    }
    resolvedTransactionId = String(lookup.transactionId);
  }
  payload = await providerRequest("https://api.flutterwave.com/v3/transactions/" + encodeURIComponent(resolvedTransactionId) + "/verify", secret);
  const data = payload?.data;
  const paidAmountMinor = parseMajorAmountToMinor(data?.amount);
  const transactionDetailsMatch = data?.tx_ref === reference &&
    String(data?.id) === resolvedTransactionId &&
    data?.currency === expectedCurrency &&
    paidAmountMinor === expectedAmountMinor;
  return {
    verified: payload?.status === "success" && data?.status === "successful" && transactionDetailsMatch,
    transactionDetailsMatch,
    providerTransactionId: data?.id == null ? resolvedTransactionId : String(data.id),
    status: data?.status || "unknown"
  };
}

function safeEqualHex(actual, expected) {
  if (typeof actual !== "string" || typeof expected !== "string" ||
      !/^[a-f0-9]+$/i.test(actual) || !/^[a-f0-9]+$/i.test(expected) ||
      actual.length !== expected.length || actual.length % 2) return false;
  return timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"));
}

function verifyPaystackWebhook(rawBody, signatureHeader, env = process.env, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (!Buffer.isBuffer(rawBody) || typeof signatureHeader !== "string") return false;
  const signingSecret = env.PAYSTACK_WEBHOOK_SECRET;
  if (signingSecret && signatureHeader.includes("v1=")) {
    const parts = Object.fromEntries(signatureHeader.split(",").map(part => {
      const i = part.indexOf("=");
      return i < 0 ? [part.trim(), ""] : [part.slice(0, i).trim(), part.slice(i + 1).trim()];
    }));
    const timestamp = Number(parts.t);
    if (!Number.isInteger(timestamp) || Math.abs(nowSeconds - timestamp) > 300) return false;
    const expected = createHmac("sha512", signingSecret).update(String(timestamp) + ".").update(rawBody).digest("hex");
    return signatureHeader.split(",").some(part => {
      const match = part.trim().match(/^v1=(?:[^:]+:)?([a-f0-9]{128})$/i);
      return match ? safeEqualHex(match[1], expected) : false;
    });
  }
  const secret = getPaystackSecret(env);
  if (!secret) return false;
  const expected = createHmac("sha512", secret).update(rawBody).digest("hex");
  return safeEqualHex(signatureHeader, expected);
}

function getPaystackWebhookDiagnostics(rawBody, headers = {}, env = process.env) {
  const modern = String(headers["paystack-signature"] || "");
  const legacy = String(headers["x-paystack-signature"] || "");
  return {
    rawBodyPresent: Buffer.isBuffer(rawBody),
    rawBodyBytes: Buffer.isBuffer(rawBody) ? rawBody.length : 0,
    modernHeaderPresent: Boolean(modern),
    legacyHeaderPresent: Boolean(legacy),
    webhookSecretConfigured: Boolean(env.PAYSTACK_WEBHOOK_SECRET),
    apiSecretConfigured: Boolean(getPaystackSecret(env)),
    modernSignatureValid: Boolean(modern && verifyPaystackWebhook(rawBody, modern, env)),
    legacySignatureValid: Boolean(legacy && verifyPaystackWebhook(rawBody, legacy, env))
  };
}

function verifyPaystackWebhookHeaders(rawBody, headers = {}, env = process.env) {
  const diagnostics = getPaystackWebhookDiagnostics(rawBody, headers, env);
  return diagnostics.modernSignatureValid || diagnostics.legacySignatureValid;
}

function getPaystackSignatureHeader(headers = {}) {
  return String(headers["paystack-signature"] || headers["x-paystack-signature"] || "");
}
function isValidFlutterwaveTransactionId(value) {
  return /^\d{1,30}$/.test(String(value || ""));
}

function verifyFlutterwaveWebhook(signature, env = process.env) {
  const expected = getFlutterwaveWebhookSecretHash(env);
  if (typeof signature !== "string" || typeof expected !== "string" || !expected) return false;
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}


function verifyFlutterwaveV4Webhook(rawBody, signature, env = process.env) {
  const secretHash = getFlutterwaveWebhookSecretHash(env);
  if (!Buffer.isBuffer(rawBody) || typeof signature !== "string" ||
      !signature || typeof secretHash !== "string" || !secretHash) return false;
  const expected = createHmac("sha256", secretHash).update(rawBody).digest("base64");
  const actualBytes = Buffer.from(signature, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

function isValidFlutterwaveV4ChargeId(value) {
  return typeof value === "string" && /^chg_[A-Za-z0-9]{6,80}$/.test(value);
}

module.exports = {
  initializePayment, initializeFlutterwaveLiveTestPayment, verifyFlutterwaveTransactionByReference, verifyPayment, makeReference, getPaystackSecret, getFlutterwaveSecret, getFlutterwaveWebhookSecretHash, verifyPaystackWebhook, verifyPaystackWebhookHeaders, getPaystackWebhookDiagnostics, verifyFlutterwaveWebhook,
  isValidFlutterwaveTransactionId, isValidFlutterwaveV4ChargeId, verifyFlutterwaveV4Webhook, getPaystackSignatureHeader, assertAmount, assertCurrency, assertProviderEnabled, parseMajorAmountToMinor
};
