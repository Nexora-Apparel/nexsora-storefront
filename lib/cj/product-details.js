"use strict";

const { cjRequest } = require("./client");

function variantArray(value, depth = 0) {
  if (depth > 4 || value == null) return [];
  if (Array.isArray(value)) return value.filter(item => item && typeof item === "object");
  if (typeof value !== "object") return [];
  for (const key of ["variants", "variantList", "list", "records", "content"]) {
    if (value[key] !== undefined) {
      const found = variantArray(value[key], depth + 1);
      if (found.length) return found;
    }
  }
  return [];
}

function validPayload(payload) {
  return payload && payload.result !== false && payload.success !== false && payload.data != null;
}

async function getProductWithVariants({ pid, productSku, countryCode, request = cjRequest }) {
  if ((!pid && !productSku) || (pid && productSku)) {
    throw new Error("provide_one_product_identifier");
  }

  const identifier = pid ? { pid: String(pid) } : { productSku: String(productSku) };
  const detailParams = new URLSearchParams(identifier);
  let product = null;
  let detailError = null;

  // Product details are fetched without a warehouse filter so a product is not
  // hidden merely because it has no stock in the currently selected warehouse.
  try {
    const detailPayload = await request("/product/query?" + detailParams.toString());
    if (!validPayload(detailPayload) || typeof detailPayload.data !== "object" || Array.isArray(detailPayload.data)) {
      throw new Error("cj_product_details_empty");
    }
    product = detailPayload.data;
  } catch (error) {
    detailError = error;
  }

  let variants = variantArray(product?.variants || product?.variantList);
  if (!variants.length) {
    const variantParams = new URLSearchParams(identifier);
    if (countryCode) variantParams.set("countryCode", String(countryCode).toUpperCase());
    try {
      const variantPayload = await request("/product/variant/query?" + variantParams.toString());
      if (!validPayload(variantPayload)) throw new Error("cj_variant_query_empty");
      variants = variantArray(variantPayload.data);
    } catch (error) {
      // A warehouse-specific query can be unavailable for a particular account
      // or warehouse. Retry without the filter rather than failing product lookup.
      if (countryCode) {
        try {
          const fallbackParams = new URLSearchParams(identifier);
          const fallbackPayload = await request("/product/variant/query?" + fallbackParams.toString());
          if (!validPayload(fallbackPayload)) throw new Error("cj_variant_query_empty");
          variants = variantArray(fallbackPayload.data);
        } catch (fallbackError) {
          if (!product && detailError) {
            fallbackError.stage = "product_and_variant_lookup";
            throw fallbackError;
          }
          if (!product) {
            fallbackError.stage = "variant_lookup";
            throw fallbackError;
          }
        }
      } else if (!product) {
        error.stage = "variant_lookup";
        throw error;
      }
    }
  }

  if (!product && !variants.length) {
    const error = detailError || new Error("cj_product_unavailable");
    error.stage = "product_details";
    throw error;
  }

  return {
    ...(product || { pid: String(pid || ""), productSku: String(productSku || "") }),
    variants
  };
}

module.exports = { getProductWithVariants, variantArray };
