"use strict";

const { createHmac, timingSafeEqual, randomUUID } = require("node:crypto");
const { isCheckoutEnabled, isPreviewSandboxPaystackEnabled, isPreviewSandboxFlutterwaveEnabled } = require("./preview-sandbox");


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

function assertProviderEnabled(provider, currency, env) {
  if (!isCheckoutEnabled(env)) throw new Error("Checkout release gate is closed");
  if (isPreviewSandboxPaystackEnabled(env) || isPreviewSandboxFlutterwaveEnabled(env)) {
    const allowed = (provider === "paystack" && currency === "NGN" && isPreviewSandboxPaystackEnabled(env)) ||
      (provider === "flutterwave" && currency === "USD" && isPreviewSandboxFlutterwaveEnabled(env));
    if (!allowed) throw new Error("Preview sandbox supports only its explicitly enabled provider and currency");
    return;
  }
  const flags = {
    paystack: { NGN: "PAYSTACK_NGN_ENABLED" },
    flutterwave: { USD: "FLUTTERWAVE_USD_ENABLED", NGN: "FLUTTERWAVE_NGN_ENABLED" }
  };
  const secretName = provider === "paystack" ? "PAYSTACK_SECRET_KEY" : "FLW_SECRET_KEY";
  if (!env[secretName]) throw new Error("Payment provider credentials are not configured");
  if (env[flags[provider]?.[currency]] !== "true") throw new Error("Selected payment currency is not enabled");
}

async function providerRequest(url, secret, body) {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + secret,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15000)
  });
  let payload;
  try { payload = await response.json(); } catch { throw new Error("Payment provider returned invalid JSON"); }
  if (!response.ok || payload?.status === false || payload?.status === "error") {
    throw new Error("Payment provider request failed");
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

async function initializePayment({ provider, currency, amountMinor, email, reference, callbackUrl, metadata = {} }, env = process.env) {
  assertAmount(amountMinor);
  assertEmail(email);
  assertCurrency(provider, currency);
  assertProviderEnabled(provider, currency, env);
  if (provider === "flutterwave" && env.FLW_API_VERSION === "v4") {
    throw new Error("Flutterwave v4 checkout initiation is not implemented; keep v3 Standard enabled");
  }
  const redirectUrl = assertHttpsUrl(callbackUrl, "callbackUrl");
  const secret = provider === "paystack" ? env.PAYSTACK_SECRET_KEY : env.FLW_SECRET_KEY;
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
    customer: { email }, meta: metadata,
    customizations: { title: "NEXSORA", description: "NEXSORA order payment" }
  });
  const url = payload?.data?.link;
  if (payload?.status !== "success" || typeof url !== "string") throw new Error("Flutterwave did not return a checkout URL");
  assertHttpsUrl(url, "Flutterwave checkout URL");
  return { provider, reference: txReference, checkoutUrl: url };
}

async function verifyPayment({ provider, reference, transactionId, expectedAmountMinor, expectedCurrency }, env = process.env) {
  assertAmount(expectedAmountMinor);
  assertCurrency(provider, expectedCurrency);
  const flutterwaveV4 = provider === "flutterwave" && env.FLW_API_VERSION === "v4";
  const secret = provider === "paystack" ? env.PAYSTACK_SECRET_KEY : env.FLW_SECRET_KEY;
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
  if (!/^\d{1,30}$/.test(String(transactionId || ""))) throw new TypeError("A valid Flutterwave transaction ID is required");
  payload = await providerRequest("https://api.flutterwave.com/v3/transactions/" + encodeURIComponent(String(transactionId)) + "/verify", secret);
  const data = payload?.data;
  const paidAmountMinor = parseMajorAmountToMinor(data?.amount);
  return {
    verified: payload?.status === "success" && data?.status === "successful" &&
      data?.tx_ref === reference && String(data?.id) === String(transactionId) && data?.currency === expectedCurrency &&
      paidAmountMinor === expectedAmountMinor,
    providerTransactionId: data?.id == null ? null : String(data.id),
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
  const secret = env.PAYSTACK_SECRET_KEY;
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
    apiSecretConfigured: Boolean(env.PAYSTACK_SECRET_KEY),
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
  const expected = env.FLW_WEBHOOK_SECRET_HASH;
  if (typeof signature !== "string" || typeof expected !== "string" || !expected) return false;
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}


function verifyFlutterwaveV4Webhook(rawBody, signature, env = process.env) {
  const secretHash = env.FLW_WEBHOOK_SECRET_HASH;
  if (!Buffer.isBuffer(rawBody) || typeof signature !== "string" ||
      !signature || typeof secretHash !== "string" || !secretHash) return false;
  const expected = createHmac("sha256", secretHash).update(rawBody).digest("base64");
  const actualBytes = Buffer.from(signature, "utf8");
  const expectedBytes = Buffer.from(expected, "utf8");
  return actualBytes.length === expectedBytes.length && timingSafeEqual(actualBytes, expectedBytes);
}

function parseFlutterwaveV3WebhookPayload(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const nested = body.data && typeof body.data === "object" && !Array.isArray(body.data)
    ? body.data
    : null;
  const transaction = nested || body;
  const eventName = String(body.event || body.type || "");
  const status = String(transaction.status || "");
  const actionable = status === "successful" &&
    (nested ? eventName === "charge.completed" : eventName === "");
  if (!actionable) return null;
  const reference = String(transaction.tx_ref || transaction.txRef || "");
  const transactionId = String(transaction.id ?? "");
  if (!reference || !/^\\d{1,30}$/.test(transactionId)) return null;
  return { reference, transactionId };
}

function isValidFlutterwaveV4ChargeId(value) {
  return typeof value === "string" && /^chg_[A-Za-z0-9]{6,80}$/.test(value);
}

module.exports = {
  initializePayment, verifyPayment, verifyPaystackWebhook, verifyPaystackWebhookHeaders, getPaystackWebhookDiagnostics, verifyFlutterwaveWebhook,
  isValidFlutterwaveTransactionId, isValidFlutterwaveV4ChargeId, verifyFlutterwaveV4Webhook, parseFlutterwaveV3WebhookPayload, getPaystackSignatureHeader, assertAmount, assertCurrency, assertProviderEnabled, parseMajorAmountToMinor
};
