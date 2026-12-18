"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text } = require("../../../admin-products");
const { getProductWithVariants } = require("../../../cj/product-details");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;

    const pid = text(req.query?.pid, 200);
    const productSku = text(req.query?.productSku, 200);
    if ((!pid && !productSku) || (pid && productSku)) {
      return res.status(400).json({ ok: false, error: "provide_one_product_identifier" });
    }

    const countryCode = text(req.query?.countryCode, 2).toUpperCase();
    if (countryCode && !/^[A-Z]{2}$/.test(countryCode)) {
      return res.status(400).json({ ok: false, error: "invalid_country_code" });
    }

    const product = await getProductWithVariants({ pid, productSku, countryCode });
    return res.status(200).json({ ok: true, product });
  } catch (error) {
    const reason = String(error?.message || "");
    const safeReason = ["cj_api_key_missing", "cj_authentication_failed", "cj_api_request_failed"].includes(reason)
      ? reason : "cj_product_unavailable";
    return res.status(502).json({
      ok: false,
      error: safeReason,
      stage: String(error?.stage || "product_lookup").slice(0, 48),
      cjCode: Number.isFinite(Number(error?.cjCode)) ? Number(error.cjCode) : null,
      cjMessage: String(error?.cjMessage || "").slice(0, 200),
      requestId: String(error?.cjRequestId || "").slice(0, 64)
    });
  }
};
