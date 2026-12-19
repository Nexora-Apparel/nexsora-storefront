"use strict";

function safeHttpsUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" ? url.toString() : "";
  } catch { return ""; }
}
function skuForVariant(baseSku, label) {
  const suffix = String(label || "").toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (String(baseSku || "NXS-PRODUCT") + "-" + suffix).slice(0, 60);
}
function buildStoreProductPayload(product, imageUrl) {
  const image = safeHttpsUrl(imageUrl);
  const price = Number(product?.price_usd_cents) / 100;
  if (!product || !/^[0-9a-f-]{36}$/i.test(String(product.id || "")) || !image ||
      !Number.isFinite(price) || price <= 0 || !String(product.name || "").trim()) {
    throw new Error("cj_store_product_payload_invalid");
  }
  return { id: product.id, title: String(product.name).slice(0, 500), image,
    description: String(product.description || "").slice(0, 5000),
    priceMin: price, priceMax: price, priceCurrency: "USD" };
}
function buildStoreVariantPayload(product, imageUrl, supplierDetail) {
  const variants = Array.isArray(product?.variants) ? product.variants : [];
  const image = safeHttpsUrl(imageUrl);
  if (!image || !variants.length || variants.length > 100) throw new Error("cj_store_variants_invalid");
  const supplierVariants = Array.isArray(supplierDetail?.variants) ? supplierDetail.variants : [];
  const seen = new Set();
  return variants.map(variant => {
    const id = String(variant?.id || ""), label = String(variant?.label || "").trim();
    if (!id || !label || seen.has(id)) throw new Error("cj_store_variants_invalid");
    seen.add(id);
    const source = supplierVariants.find(item => String(item.vid || item.id || "") ===
      String((product._cjMappings || []).find(mapping => String(mapping.store_variant_id) === id)?.supplier_variant_id || ""));
    const weight = Number(source?.variantWeight || source?.weight || 0);
    return { id, productId: product.id, title: label,
      sku: String(variant.sku || "").trim() || skuForVariant(product.dsers_sku, label),
      image, shopPrice: Number(variant.priceUsdCents ?? product.price_usd_cents) / 100,
      shopPriceCurrency: "USD", ...(Number.isFinite(weight) && weight > 0 ? { weight, weightUnit: "g" } : {}) };
  });
}
function validateCjSupplierVariants(detail, mappings, expectedProductId, expectedProductSku) {
  if (!detail || String(detail.pid || "") !== String(expectedProductId) ||
      String(detail.productSku || "") !== String(expectedProductSku)) return false;
  const variants = Array.isArray(detail.variants) ? detail.variants : [];
  return mappings.length > 0 && mappings.every(mapping => {
    const variant = variants.find(item => String(item.vid || item.id || "") === String(mapping.supplier_variant_id));
    return variant && String(variant.variantSku || variant.sku || "") === String(mapping.supplier_variant_sku) &&
      Number.isFinite(Number(mapping.supplier_cost_usd_cents)) &&
      Math.round(Number(variant.variantSellPrice) * 100) === Number(mapping.supplier_cost_usd_cents);
  });
}
function validateConnectionRows(rows, expected, expectedCjProductId) {
  if (!Array.isArray(rows) || rows.length !== expected.length) return false;
  const actual = new Map(rows.map(row => [String(row.platformVariantId), row]));
  return expected.every(item => {
    const row = actual.get(String(item.platformVariantId));
    return row && String(row.platformProductId) === String(item.platformProductId) &&
      String(row.cjProductId) === String(expectedCjProductId) &&
      String(row.cjVariantId) === String(item.cjVariantId);
  });
}
module.exports = {
  buildStoreProductPayload, buildStoreVariantPayload, validateCjSupplierVariants, validateConnectionRows
};
