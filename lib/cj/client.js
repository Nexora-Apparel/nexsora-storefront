"use strict";

const TOKEN_URL = "https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken";
const API_BASE = "https://developers.cjdropshipping.com/api2.0/v1";
let tokenCache = null;
let tokenPromise = null;
let tokenPromiseKey = null;

function safeExpiry(value) {
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? parsed : Date.now() + 6 * 60 * 60 * 1000;
}

async function readJson(response) {
  try { return await response.json(); } catch { throw new Error("cj_invalid_json_response"); }
}

async function getAccessToken({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const apiKey = String(env.CJ_API_KEY || "").trim();
  if (!apiKey) throw new Error("cj_api_key_missing");
  if (typeof fetchImpl !== "function") throw new Error("cj_fetch_unavailable");

  if (tokenCache && tokenCache.apiKey === apiKey && tokenCache.expiresAt > Date.now() + 5 * 60 * 1000) return tokenCache.accessToken;
  if (tokenPromise && tokenPromiseKey === apiKey) return tokenPromise;

  const pending = (async () => {
    const response = await fetchImpl(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ apiKey }),
      signal: AbortSignal.timeout(12000)
    });
    const payload = await readJson(response);
    const data = payload?.data || {};
    const accessToken = String(data.accessToken || "");
    const hasCode = payload?.code !== undefined && payload?.code !== null;
    const code = hasCode ? Number(payload.code) : null;
    const providerAccepted = !hasCode || code === 200 || code === 0;
    if (!response.ok || !providerAccepted || payload?.result === false || payload?.success === false || !accessToken) {
      const error = new Error("cj_authentication_failed");
      error.cjCode = Number.isFinite(code) ? code : null;
      error.cjRequestId = String(payload?.requestId || "").slice(0, 64);
      error.httpStatus = response.status;
      throw error;
    }
    tokenCache = {
      apiKey,
      accessToken,
      expiresAt: safeExpiry(data.accessTokenExpiryDate)
    };
    return accessToken;
  })();

  tokenPromise = pending;
  tokenPromiseKey = apiKey;
  try { return await pending; }
  finally {
    if (tokenPromise === pending) { tokenPromise = null; tokenPromiseKey = null; }
  }
}

async function cjRequest(path, { method = "GET", body, env = process.env, fetchImpl = globalThis.fetch } = {}) {
  const token = await getAccessToken({ env, fetchImpl });
  const response = await fetchImpl(API_BASE + path, {
    method,
    headers: {
      "CJ-Access-Token": token,
      "Content-Type": "application/json",
      "Referer": "https://shopnexsora.store/"
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(15000)
  });
  const payload = await readJson(response);
  if (!response.ok || payload?.result === false || payload?.success === false) {
    const error = new Error("cj_api_request_failed");
    error.cjCode = Number.isFinite(Number(payload?.code)) ? Number(payload.code) : null;
    error.cjMessage = String(payload?.message || "").slice(0, 240);
    error.cjRequestId = String(payload?.requestId || "").slice(0, 64);
    error.httpStatus = response.status;
    throw error;
  }
  return payload;
}

async function getAccountBalance(options = {}) {
  const payload = await cjRequest("/shopping/pay/getBalance", options);
  const amount = Number(payload?.data?.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new Error("cj_balance_response_invalid");
  return {
    amountUsd: amount,
    bonusUsd: Number.isFinite(Number(payload?.data?.noWithdrawalAmount))
      ? Number(payload.data.noWithdrawalAmount) : null,
    frozenUsd: Number.isFinite(Number(payload?.data?.freezeAmount))
      ? Number(payload.data.freezeAmount) : null
  };
}

async function cjOrderRequest(path, options = {}) {
  const orderApiKey = String(process.env.CJ_ORDER_API_KEY || "");
  if (!orderApiKey) throw new Error("cj_order_api_key_missing");
  return cjRequest(path, { ...options, env: { ...process.env, CJ_API_KEY: orderApiKey } });
}

function clearTokenCache() { tokenCache = null; tokenPromise = null; tokenPromiseKey = null; }

module.exports = { getAccessToken, cjRequest, cjOrderRequest, getAccountBalance, clearTokenCache };
