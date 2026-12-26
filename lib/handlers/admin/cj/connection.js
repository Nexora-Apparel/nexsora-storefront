"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin } = require("../../../admin-products");
const { getAccessToken, getAccountBalance } = require("../../../cj/client");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;
    if (!String(process.env.CJ_API_KEY || process.env.CJ_ORDER_API_KEY || "").trim()) {
      return res.status(200).json({ ok: true, connected: false, reason: "cj_api_key_missing" });
    }

    // Connection status must reflect authentication, not the optional balance endpoint.
    // CJ account balance is read-only and may be unavailable independently of API auth.
    await getAccessToken();

    let balance = null;
    try {
      balance = await getAccountBalance();
    } catch {
      balance = null;
    }

    return res.status(200).json({
      ok: true,
      connected: true,
      account: "CJ API",
      balance,
      balanceAvailable: balance !== null
    });
  } catch (error) {
    const reason = String(error?.message || "");
    const safeReason = reason === "cj_api_key_missing" ? reason
      : reason === "cj_authentication_failed" ? reason
      : "cj_connection_unavailable";
    return res.status(502).json({
      ok: false,
      connected: false,
      error: safeReason,
      ...(Number.isFinite(error?.cjCode) ? { providerCode: error.cjCode } : {}),
      ...(error?.cjRequestId ? { requestId: error.cjRequestId } : {}),
      ...(Number.isFinite(error?.httpStatus) ? { providerHttpStatus: error.httpStatus } : {})
    });
  }
};
