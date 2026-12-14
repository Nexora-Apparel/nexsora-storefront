"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");

const COUNTRIES = new Set(["US", "GB", "DE", "FR", "IT", "ES", "NL", "BE", "AU", "CA", "CN"]);

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;

    const keyword = text(req.query?.q, 80);
    if (keyword.length < 2) return res.status(400).json({ ok: false, error: "search_query_too_short" });

    const countryRaw = text(req.query?.countryCode, 2).toUpperCase();
    const countryCode = countryRaw && COUNTRIES.has(countryRaw) ? countryRaw : undefined;
    if (countryRaw && !countryCode) return res.status(400).json({ ok: false, error: "unsupported_country_code" });

    const page = Math.max(1, Math.min(1000, Number.parseInt(req.query?.page, 10) || 1));
    const size = Math.max(1, Math.min(30, Number.parseInt(req.query?.pageSize, 10) || 20));
    const maxPriceRaw = req.query?.maxPrice;
    const maxPrice = maxPriceRaw == null || maxPriceRaw === "" ? undefined : Number(maxPriceRaw);
    if (maxPrice !== undefined && (!Number.isFinite(maxPrice) || maxPrice <= 0 || maxPrice > 10000)) {
      return res.status(400).json({ ok: false, error: "invalid_max_price" });
    }

    const params = new URLSearchParams({ page: String(page), size: String(size), keyWord: keyword });
    if (countryCode) {
      params.set("countryCode", countryCode);
      params.set("isWarehouse", "true");
    }
    if (maxPrice !== undefined) params.set("endSellPrice", String(maxPrice));
    params.set("features", "enable_description");
    const payload = await cjRequest("/product/listV2?" + params.toString());
    if (payload?.result === false || payload?.success === false) throw new Error("cj_api_request_failed");

    return res.status(200).json({
      ok: true,
      page,
      pageSize: size,
      countryCode: countryCode || null,
      catalog: payload?.data ?? null
    });
  } catch (error) {
    const reason = String(error?.message || "");
    const safeReason = ["cj_api_key_missing", "cj_authentication_failed", "cj_api_request_failed"].includes(reason)
      ? reason : "cj_catalog_unavailable";
    return res.status(502).json({ ok: false, error: safeReason });
  }
};
