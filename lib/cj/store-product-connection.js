"use strict";

const EXPECTED_PRODUCT_ID = "b1447198-de19-4b90-ba66-c69735a9f899";
const EXPECTED_CJ_PRODUCT_ID = "1528953811447066624";
const EXPECTED_VARIANTS = new Map([
  ["CJJT148905701AZ", "89cee13a-535d-4db1-821c-b88c720bec1a"],
  ["CJJT148905702BY", "28642f55-b22c-4200-bfbf-bf467569819a"]
]);

function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" ? url.toString() : "";
  } catch { return ""; }
}
function skuForVariant(baseSku, label) {
  const suffix = String(label || "").toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (String(baseSku || "NXS-WATER-DISPENSER") + "-" + suffix).slice(0, 60);
}
function buildStoreProductPayload(product, imageUrl) {
  const image = safeHttpsUrl(imageUrl);
  const price = Number(product?.price_usd_cents) / 100;
  if (!product || product.id !== EXPECTED_PRODUCT_ID || !image ||
      !Number.isFinite(price) || price <= 0 || !String(product.name || "").trim()) {
    throw new Error("cj_store_product_payload_invalid");
  }
  return {
    id: product.id,
    title: String(product.name).slice(0, 500),
    image,
    description: String(product.description || "").slice(0, 5000),
    priceMin: price,
    priceMax: price,
    priceCurrency: "USD"
  };
}
function buildStoreVariantPayload(product, imageUrl) {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const image = safeHttpsUrl(imageUrl);
  if (!image || variants.length !== EXPECTED_VARIANTS.size) throw new Error("cj_store_variants_invalid");
  const seen = new Set();
  return variants.map(variant => {
    const id = String(variant?.id || "");
    const label = String(variant?.label || "");
    if (!EXPECTED_VARIANTS.has(label === "White" ? "CJJT148905701AZ" : label === "Dark Grey" ? "CJJT148905702BY" : "") ||
        EXPECTED_VARIANTS.get(label === "White" ? "CJJT148905701AZ" : "CJJT148905702BY") !== id ||
        seen.has(id)) throw new Error("cj_store_variants_invalid");
    seen.add(id);
    return {
      id,
      productId: product.id,
      title: label,
      sku: skuForVariant(product.dsers_sku, label),
      image,
      shopPrice: Number(variant.priceUsdCents ?? product.price_usd_cents) / 100,
      shopPriceCurrency: "USD",
      weight: 270,
      weightUnit: "g"
    };
  });
}
function validateCjSupplierVariants(detail, mappings) {
  if (!detail || String(detail.pid || "") !== EXPECTED_CJ_PRODUCT_ID || String(detail.productSku || "") !== "CJJT1489057") return false;
  const variants = Array.isArray(detail.variants) ? detail.variants : [];
  return mappings.length === EXPECTED_VARIANTS.size && mappings.every(mapping => {
    const variant = variants.find(item => String(item.vid || item.id || "") === String(mapping.supplier_variant_id));
    return variant && String(variant.variantSku || variant.sku || "") === String(mapping.supplier_variant_sku) &&
      Math.round(Number(variant.variantSellPrice) * 100) === Number(mapping.supplier_cost_usd_cents);
  });
}
function validateConnectionRows(rows, expected) {
  if (!Array.isArray(rows) || rows.length !== expected.length) return false;
  const actual = new Map(rows.map(row => [String(row.platformVariantId), row]));
  return expected.every(item => {
    const row = actual.get(String(item.platformVariantId));
    return row && String(row.platformProductId) === String(item.platformProductId) &&
      String(row.cjProductId) === EXPECTED_CJ_PRODUCT_ID &&
      String(row.cjVariantId) === String(item.cjVariantId);
  });
}
module.exports = {
  EXPECTED_PRODUCT_ID, EXPECTED_CJ_PRODUCT_ID, EXPECTED_VARIANTS,
  buildStoreProductPayload, buildStoreVariantPayload, validateCjSupplierVariants, validateConnectionRows
};
