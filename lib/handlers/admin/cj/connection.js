"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, database } = require("../../admin-products");
const { getAccessToken, getAccountBalance } = require("../../cj/client");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;
    if (!process.env.CJ_API_KEY) {
      return res.status(200).json({ ok: true, connected: false, reason: "cj_api_key_missing" });
    }
    await getAccessToken();
    const balance = await getAccountBalance();
    return res.status(200).json({
      ok: true,
      connected: true,
      account: "CJ API",
      balance
    });
  } catch (error) {
    const reason = String(error?.message || "");
    const safeReason = reason === "cj_api_key_missing" ? reason
      : reason === "cj_authentication_failed" ? reason
      : reason === "cj_api_request_failed" ? reason
      : reason === "cj_balance_response_invalid" ? reason
      : "cj_connection_unavailable";
    return res.status(502).json({ ok: false, connected: false, error: safeReason });
  }
};
