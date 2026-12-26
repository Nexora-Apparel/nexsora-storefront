"use strict";

function positiveInteger(value) {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
}

function normalizeProperties(value) {
  if (!Array.isArray(value) || value.length === 0) return null;
  const unique = new Map();
  for (const item of value) {
    // CJ Product Details returns productProEnSet as string values such as
    // ["COMMON"]. Some older supplier responses use structured property
    // objects; preserve both documented representations.
    if (typeof item === "string") {
      const property = item.trim();
      if (!property) return null;
      unique.set("string:" + property, property);
      continue;
    }
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const key = JSON.stringify(item, Object.keys(item).sort());
    unique.set("object:" + key, item);
  }
  return [...unique.values()];
}

/**
 * Build a single-parcel CJ freight request from every order line.
 * Never estimates freight by multiplying a one-unit quote. Each line must
 * carry fresh CJ variant dimensions and supplier cost from the current CJ API.
 */
function buildOrderFreightRequest(items) {
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "order_items_required" };
  }

  const lines = [];
  let origin = "";
  let totalWeightGrams = 0;
  let totalVolumeCm3 = 0;
  let totalGoodsCents = 0;
  const properties = new Map();
  const skuList = [];

  for (const [index, item] of items.entries()) {
    const lineOrigin = String(item?.originCountry || "").trim().toUpperCase();
    const sku = String(item?.sku || "").trim();
    const productId = String(item?.supplierProductId || "").trim();
    const variantId = String(item?.supplierVariantId || "").trim();
    const quantity = positiveInteger(item?.quantity);
    const weight = positiveInteger(item?.unitWeightGrams);
    const volume = Number(item?.unitVolumeCm3);
    const cost = Number(item?.supplierUnitCostUsdCents);
    const props = normalizeProperties(item?.productProperties);

    if (!/^[A-Z]{2}$/.test(lineOrigin) || lineOrigin === "NG") {
      return { ok: false, error: "invalid_supplier_origin", index };
    }
    if (origin && origin !== lineOrigin) {
      return { ok: false, error: "mixed_supplier_origins_not_supported", index };
    }
    if (!sku || !productId || !variantId) {
      return { ok: false, error: "exact_supplier_variant_required", index };
    }
    if (!quantity || quantity > 99) {
      return { ok: false, error: "invalid_line_quantity", index };
    }
    if (!weight || !Number.isFinite(volume) || volume <= 0 || !Number.isSafeInteger(cost) || cost < 0) {
      return { ok: false, error: "invalid_variant_logistics_or_cost", index };
    }
    if (!props) return { ok: false, error: "cj_product_properties_required", index };

    const lineWeight = weight * quantity;
    const lineVolume = volume * quantity;
    const lineGoods = cost * quantity;
    if (![lineWeight, lineGoods].every(Number.isSafeInteger) ||
        !Number.isFinite(lineVolume) || lineVolume <= 0) {
      return { ok: false, error: "order_freight_totals_overflow", index };
    }

    origin = lineOrigin;
    totalWeightGrams += lineWeight;
    totalVolumeCm3 += lineVolume;
    totalGoodsCents += lineGoods;
    if (![totalWeightGrams, totalGoodsCents].every(Number.isSafeInteger) ||
        !Number.isFinite(totalVolumeCm3)) {
      return { ok: false, error: "order_freight_totals_overflow", index };
    }

    for (const property of props) {
      const key = JSON.stringify(property, Object.keys(property).sort());
      properties.set(key, property);
    }
    skuList.push(sku);
    lines.push({
      supplierProductId: productId,
      supplierVariantId: variantId,
      sku,
      quantity,
      unitWeightGrams: weight,
      unitVolumeCm3: volume,
      supplierUnitCostUsdCents: cost,
      productProperties: props
    });
  }

  return {
    ok: true,
    originCountry: origin,
    totalWeightGrams,
    totalVolumeCm3,
    totalGoodsUsdCents: totalGoodsCents,
    totalGoodsAmount: totalGoodsCents / 100,
    productProperties: [...properties.values()],
    skuList: [...new Set(skuList)],
    freightTrialSkuList: lines.map(line => ({
      sku: line.sku,
      skuQuantity: line.quantity,
      vid: line.supplierVariantId,
      skuWeight: line.unitWeightGrams,
      skuVolume: line.unitVolumeCm3,
      productPropList: line.productProperties
    })),
    lines
  };
}

module.exports = { buildOrderFreightRequest };
