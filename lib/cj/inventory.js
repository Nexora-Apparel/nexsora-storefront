"use strict";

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
    dispatchable: cjQuantity > 0
  };
}

module.exports = { inventoryRows, summarizeInventory };
