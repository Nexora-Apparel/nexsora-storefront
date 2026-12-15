"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;

    const pid = text(req.query?.pid, 80);
    const productSku = text(req.query?.productSku, 80);
    if ((!pid && !productSku) || (pid && productSku)) {
      return res.status(400).json({ ok: false, error: "provide_one_product_identifier" });
    }

    const countryCode = text(req.query?.countryCode, 2).toUpperCase();
    if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) {
      return res.status(400).json({ ok: false, error: "invalid_country_code" });
    }

    const params = new URLSearchParams(pid ? { pid } : { productSku });
    if (countryCode) params.set("countryCode", countryCode);
    const payload = await cjRequest("/product/query?" + params.toString());
    if (payload?.result === false || payload?.success === false || !payload?.data) {
      throw new Error("cj_api_request_failed");
    }

    return res.status(200).json({ ok: true, product: payload.data });
  } catch (error) {
    const reason = String(error?.message || "");
    const safeReason = ["cj_api_key_missing", "cj_authentication_failed", "cj_api_request_failed"].includes(reason)
      ? reason : "cj_product_unavailable";
    return res.status(502).json({ ok: false, error: safeReason });
  }
};
