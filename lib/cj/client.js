"use strict";
const TOKEN_URL = "https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken";
const API_BASE = "https://developers.cjdropshipping.com/api2.0/v1";
const { acquireCjRequestSlot } = require("./rate-limit");
let tokenCache = null, tokenPromise = null, tokenPromiseKey = null;
function safeExpiry(value) { const parsed = Date.parse(String(value || "")); return Number.isFinite(parsed) ? parsed : Date.now() + 6 * 60 * 60 * 1000; }
async function readJson(response) { try { return await response.json(); } catch { throw new Error("cj_invalid_json_response"); } }
async function getAccessToken({ env = process.env, fetchImpl = globalThis.fetch, rateGate = acquireCjRequestSlot } = {}) {
  const apiKey = String(env.CJ_API_KEY || "");
  if (!apiKey) throw new Error("cj_api_key_missing");
  if (typeof fetchImpl !== "function") throw new Error("cj_fetch_unavailable");
  if (tokenCache && tokenCache.apiKey === apiKey && tokenCache.expiresAt > Date.now() + 5 * 60 * 1000) return tokenCache.accessToken;
  if (tokenPromise && tokenPromiseKey === apiKey) return tokenPromise;
  const pending = (async () => {
    await rateGate();
    const response = await fetchImpl(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ apiKey }), signal: AbortSignal.timeout(12000) });
    const payload = await readJson(response), data = payload?.data || {}, accessToken = String(data.accessToken || "");
    if (!response.ok || payload?.success !== true || !accessToken) throw new Error("cj_authentication_failed");
    tokenCache = { apiKey, accessToken, expiresAt: safeExpiry(data.accessTokenExpiryDate) };
    return accessToken;
  })();
  tokenPromise = pending; tokenPromiseKey = apiKey;
  try { return await pending; } finally { if (tokenPromise === pending) { tokenPromise = null; tokenPromiseKey = null; } }
}
function isQpsLimit(error) { return error?.httpStatus === 429 || Number(error?.cjCode) === 1600200 || /QPS limit|Too Many Requests/i.test(String(error?.cjMessage || "")); }
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
async function cjRequest(path, { method = "GET", body, env = process.env, fetchImpl = globalThis.fetch, rateGate = acquireCjRequestSlot, sleepImpl = sleep, maxQpsRetries = 2 } = {}) {
  const token = await getAccessToken({ env, fetchImpl, rateGate });
  let attempt = 0;
  while (true) {
    await rateGate();
    try {
      const response = await fetchImpl(API_BASE + path, {
        method, headers: { "CJ-Access-Token": token, "Content-Type": "application/json", "Referer": "https://shopnexsora.store/" },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(15000)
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
    } catch (error) {
      if (!isQpsLimit(error) || attempt >= maxQpsRetries) throw error;
      attempt += 1;
      await sleepImpl(1250 * (2 ** (attempt - 1)));
    }
  }
}
async function getAccountBalance(options = {}) {
  const payload = await cjRequest("/shopping/pay/getBalance", options), amount = Number(payload?.data?.amount);
  if (!Number.isFinite(amount) || amount < 0) throw new Error("cj_balance_response_invalid");
  return { amountUsd: amount, bonusUsd: Number.isFinite(Number(payload?.data?.noWithdrawalAmount)) ? Number(payload.data.noWithdrawalAmount) : null, frozenUsd: Number.isFinite(Number(payload?.data?.freezeAmount)) ? Number(payload.data.freezeAmount) : null };
}
function clearTokenCache() { tokenCache = null; tokenPromise = null; tokenPromiseKey = null; }
module.exports = { getAccessToken, cjRequest, getAccountBalance, clearTokenCache, isQpsLimit };
