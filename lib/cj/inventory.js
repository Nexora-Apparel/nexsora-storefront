"use strict";

const SKU = /^[A-Za-z0-9_-]{3,100}$/;

function inventoryRows(payload, variantId) {
  if (payload?.result !== true || !Array.isArray(payload?.data)) return [];
  return payload.data.filter(row => !variantId || String(row?.vid) === String(variantId));
}

function summarizeInventory(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error("cj_variant_inventory_not_returned");
  }

  const quantity = value => Math.max(0, Number(value) || 0);
  const cjQuantity = rows.reduce((sum, row) => sum + quantity(row?.cjInventoryNum), 0);
  const factoryQuantity = rows.reduce((sum, row) => sum + quantity(row?.factoryInventoryNum), 0);
  const totalQuantity = rows.reduce((sum, row) => {
    const total = Number(row?.totalInventoryNum);
    return sum + quantity(Number.isFinite(total)
      ? total
      : quantity(row?.cjInventoryNum) + quantity(row?.factoryInventoryNum));
  }, 0);
  const warehouseNames = [...new Set(rows.map(row => String(row?.areaEn || "").trim()).filter(Boolean))];
  const countries = [...new Set(rows.map(row => String(row?.countryCode || "").trim().toUpperCase()).filter(value => /^[A-Z]{2}$/.test(value)))];

  return {
    totalQuantity,
    cjQuantity,
    factoryQuantity,
    country: countries.length === 1 ? countries[0] : null,
    warehouseName: warehouseNames.join(", ").slice(0, 200) || null,
    supplierAvailable: totalQuantity > 0,
    fulfillmentMode: cjQuantity > 0 ? "cj_warehouse" : factoryQuantity > 0 ? "factory_sourcing" : "unavailable"
  };
}

async function fetchVariantInventory(mapping, { request, wait = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  if (typeof request !== "function") throw new Error("cj_inventory_request_unavailable");
  const variantSku = String(mapping?.supplier_variant_sku || "").trim();
  let primaryError = null;

  if (SKU.test(variantSku)) {
    try {
      const payload = await request("/product/stock/queryBySku?sku=" + encodeURIComponent(variantSku));
      const rows = inventoryRows(payload, null);
      if (rows.length) return { rows, source: "variant_sku" };
      primaryError = new Error("cj_variant_inventory_not_returned");
    } catch (error) {
      primaryError = error;
    }
  }

  if (["cj_api_key_missing", "cj_authentication_failed"].includes(String(primaryError?.message || ""))) {
    throw primaryError;
  }

  if (primaryError) await wait(1200);
  try {
    const payload = await request("/product/stock/queryByVid?vid=" + encodeURIComponent(mapping.supplier_variant_id));
    const rows = inventoryRows(payload, mapping.supplier_variant_id);
    if (rows.length) return { rows, source: "variant_id" };
  } catch (fallbackError) {
    if (primaryError && !fallbackError.cjCode) fallbackError.cause = primaryError;
    throw fallbackError;
  }
  throw primaryError || new Error("cj_variant_inventory_not_returned");
}

module.exports = { inventoryRows, summarizeInventory, fetchVariantInventory };
