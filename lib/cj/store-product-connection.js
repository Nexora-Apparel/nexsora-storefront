"use strict";


function getNativeConnectionConfig(originCountry) {
  const origin = String(originCountry || "").trim().toUpperCase();
  const configs = {
    CN: { defaultArea: 1, logistics: "CJPacket SP Sensitive" },
    US: { defaultArea: 2, logistics: "USPS+" }
  };
  return configs[origin] || null;
}

function selectDispatchOrigin(inventoryData, mappings) {
  const variantRows = Array.isArray(inventoryData?.variantInventories) ? inventoryData.variantInventories : [];
  if (!Array.isArray(mappings) || mappings.length === 0 || variantRows.length === 0) return null;
  const perCountry = new Map();
  for (const mapping of mappings) {
    const variant = variantRows.find(item => String(item.vid || "") === String(mapping.supplier_variant_id));
    if (!variant || !Array.isArray(variant.inventory)) return null;
    const variantCountries = new Map();
    for (const row of variant.inventory) {
      const country = String(row.countryCode || "").trim().toUpperCase();
      const cj = Math.max(0, Number(row.cjInventory ?? row.cjInventoryNum ?? 0) || 0);
      const factory = Math.max(0, Number(row.factoryInventory ?? row.factoryInventoryNum ?? 0) || 0);
      const total = Math.max(0, Number(row.totalInventory ?? row.totalInventoryNum ?? 0) || 0, cj + factory);
      if (country && total > 0) variantCountries.set(country, { total, cj, factory });
    }
    if (variantCountries.size === 0) return null;
    for (const country of Array.from(perCountry.keys())) {
      if (!variantCountries.has(country)) perCountry.delete(country);
    }
    for (const [country, stock] of variantCountries) {
      if (!perCountry.has(country)) perCountry.set(country, { total: 0, cj: 0, factory: 0 });
      const aggregate = perCountry.get(country);
      aggregate.total += stock.total;
      aggregate.cj += stock.cj;
      aggregate.factory += stock.factory;
    }
  }
  const candidates = Array.from(perCountry.entries())
    .filter(([country]) => Boolean(getNativeConnectionConfig(country)))
    .sort((a, b) => b[1].total - a[1].total || a[0].localeCompare(b[0]));
  if (!candidates.length) return null;
  const [countryCode, stock] = candidates[0];
  return { countryCode, ...stock, variantCount: mappings.length };
}
function safeHttpsUrl(value) {
  try { const url = new URL(String(value || "")); return url.protocol === "https:" ? url.toString() : ""; }
  catch { return ""; }
}
function skuForVariant(baseSku, label) {
  const suffix = String(label || "").toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "");
  return (String(baseSku || "NXS-PRODUCT") + "-" + suffix).slice(0, 60);
}
function normalizeStoreVariants(product) {
  const variants = Array.isArray(product?.variants) ? product.variants.filter(Boolean) : [];
  if (variants.length) return variants;
  const id = String(product?.id || "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new Error("cj_store_default_variant_identity_invalid");
  return [{ id, label: "Default", sku: String(product.dsers_sku || ("NXS-" + id.replace(/-/g, "").slice(0, 12))).slice(0, 60),
    priceUsdCents: Number(product.price_usd_cents) }];
}
function normalizeStoreMappings(product, mappings) {
  const variants = normalizeStoreVariants(product);
  const rows = Array.isArray(mappings) ? mappings : [];
  if (!Array.isArray(product?.variants) || product.variants.length === 0) {
    if (rows.length !== 1 || (rows[0].store_variant_id != null && String(rows[0].store_variant_id) !== String(product.id))) return null;
    return [{ ...rows[0], store_variant_id: String(product.id) }];
  }
  return rows;
}
function buildStoreProductPayload(product, imageUrl) {
  const image = safeHttpsUrl(imageUrl), price = Number(product?.price_usd_cents) / 100;
  if (!product || !/^[0-9a-f-]{36}$/i.test(String(product.id || "")) || !image ||
      !Number.isFinite(price) || price <= 0 || !String(product.name || "").trim()) throw new Error("cj_store_product_payload_invalid");
  return { id: product.id, title: String(product.name).slice(0, 500), image,
    description: String(product.description || "").slice(0, 5000), priceMin: price, priceMax: price, priceCurrency: "USD" };
}
function buildStoreVariantPayload(product, imageUrl, supplierDetail) {
  const variants = normalizeStoreVariants(product), image = safeHttpsUrl(imageUrl);
  if (!image || !variants.length || variants.length > 100) throw new Error("cj_store_variants_invalid");
  const supplierVariants = Array.isArray(supplierDetail?.variants) ? supplierDetail.variants : [];
  const mappings = Array.isArray(product._cjMappings) ? product._cjMappings : [];
  const seen = new Set();
  return variants.map(variant => {
    const id = String(variant?.id || ""), label = String(variant?.label || "").trim();
    if (!id || !label || seen.has(id)) throw new Error("cj_store_variants_invalid");
    seen.add(id);
    const mapping = mappings.find(item => String(item.store_variant_id) === id);
    const source = supplierVariants.find(item => String(item.vid || item.id || "") === String(mapping?.supplier_variant_id || ""));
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
      String(row.cjProductId) === String(expectedCjProductId) && String(row.cjVariantId) === String(item.cjVariantId);
  });
}
module.exports = { normalizeStoreVariants, normalizeStoreMappings, getNativeConnectionConfig, selectDispatchOrigin, buildStoreProductPayload, buildStoreVariantPayload,
  validateCjSupplierVariants, validateConnectionRows };
