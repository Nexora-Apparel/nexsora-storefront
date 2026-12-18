"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildOrderFreightRequest } = require("../lib/cj/order-freight");

const props = [{ attrName: "Material", attrValue: "Aluminium" }];
const line = (overrides = {}) => ({
  originCountry: "CN",
  supplierProductId: "P100",
  supplierVariantId: "V100",
  sku: "SKU-100",
  quantity: 1,
  unitWeightGrams: 250,
  unitVolumeCm3: 80,
  supplierUnitCostUsdCents: 1028,
  productProperties: props,
  ...overrides
});

test("aggregates multiple order lines into one parcel quote request", () => {
  const result = buildOrderFreightRequest([
    line(),
    line({
      supplierProductId: "P200",
      supplierVariantId: "V200",
      sku: "SKU-200",
      quantity: 2,
      unitWeightGrams: 400,
      unitVolumeCm3: 120,
      supplierUnitCostUsdCents: 550,
      productProperties: [{ attrName: "Material", attrValue: "Steel" }]
    })
  ]);
  assert.equal(result.ok, true);
  assert.equal(result.totalWeightGrams, 1050);
  assert.equal(result.totalVolumeCm3, 320);
  assert.equal(result.totalGoodsUsdCents, 2128);
  assert.equal(result.totalGoodsAmount, 21.28);
  assert.deepEqual(result.skuList, ["SKU-100", "SKU-200"]);
  assert.equal(result.freightTrialSkuList.length, 2);
  assert.equal(result.freightTrialSkuList[1].skuQuantity, 2);
  assert.equal(result.freightTrialSkuList[0].skuVolume, 80);
  assert.deepEqual(result.freightTrialSkuList[0].productPropList, props);
  assert.equal(result.productProperties.length, 2);
});

test("aggregates quantity for repeated units of the same exact variant", () => {
  const result = buildOrderFreightRequest([line({ quantity: 3 })]);
  assert.equal(result.ok, true);
  assert.equal(result.totalWeightGrams, 750);
  assert.equal(result.totalVolumeCm3, 240);
  assert.equal(result.totalGoodsUsdCents, 3084);
  assert.equal(result.freightTrialSkuList[0].skuQuantity, 3);
});

test("rejects missing order lines and incomplete supplier variant data", () => {
  assert.equal(buildOrderFreightRequest([]).error, "order_items_required");
  assert.equal(buildOrderFreightRequest([line({ sku: "" })]).error, "exact_supplier_variant_required");
  assert.equal(buildOrderFreightRequest([line({ productProperties: [] })]).error, "cj_product_properties_required");
});

test("rejects Nigeria and mixed warehouse origins", () => {
  assert.equal(buildOrderFreightRequest([line({ originCountry: "NG" })]).error, "invalid_supplier_origin");
  assert.equal(
    buildOrderFreightRequest([line(), line({ originCountry: "US", supplierVariantId: "V200", sku: "SKU-200" })]).error,
    "mixed_supplier_origins_not_supported"
  );
});

test("rejects invalid quantities, dimensions, costs and arithmetic overflow", () => {
  assert.equal(buildOrderFreightRequest([line({ quantity: 0 })]).error, "invalid_line_quantity");
  assert.equal(buildOrderFreightRequest([line({ unitWeightGrams: 0 })]).error, "invalid_variant_logistics_or_cost");
  assert.equal(buildOrderFreightRequest([line({ unitVolumeCm3: 0 })]).error, "invalid_variant_logistics_or_cost");
  assert.equal(buildOrderFreightRequest([line({ supplierUnitCostUsdCents: -1 })]).error, "invalid_variant_logistics_or_cost");
  assert.equal(buildOrderFreightRequest([line({ quantity: 99, supplierUnitCostUsdCents: Number.MAX_SAFE_INTEGER })]).error, "order_freight_totals_overflow");
});
