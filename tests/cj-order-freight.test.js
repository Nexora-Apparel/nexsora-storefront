"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildOrderFreightRequest } = require("../lib/cj/order-freight");
const { quoteCost, chooseQuotes } = require("../lib/cj/shipping-quotes");
const { resolveFreightOrigins, selectCommonFreightOrigin, selectQuotesByOrigin } = require("../lib/cj/freight-origins");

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

test("accepts CJ productProEnSet string properties such as COMMON", () => {
  const result = buildOrderFreightRequest([line({ productProperties: ["COMMON"] })]);
  assert.equal(result.ok, true);
  assert.deepEqual(result.productProperties, ["COMMON"]);
  assert.deepEqual(result.freightTrialSkuList[0].productPropList, ["COMMON"]);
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


test("parses CJ documented nested cjRespDTO postage fields", () => {
  const row = {
    arrivalTime: "8-15",
    option: { enName: "CJPacket Postal" },
    destArea: { shortCode: "US" },
    srcArea: { shortCode: "CN" },
    postage: 3.55,
    remoteFee: 0,
    discountFee: 4.09,
    wrapPostage: 4.09,
    cjRespDTO: { postage: "3.55", remoteFee: "0.00" }
  };
  // CJ documents wrapPostage/discountFee as the charge, not postage + wrapPostage.
  assert.equal(quoteCost(row), 409);
  const quotes = chooseQuotes([row]);
  assert.equal(quotes.length, 1);
  assert.equal(quotes[0].name, "CJPacket Postal");
  assert.equal(quotes[0].cost, 409);
  assert.deepEqual(quotes[0].roles, ["cheapest", "fastest", "balanced", "recommended"]);
  const persisted = quotes.map(quote => ({
    logistics_name: quote.name,
    shipping_cost_usd_cents: quote.cost,
    estimated_delivery_min_days: quote.min,
    estimated_delivery_max_days: quote.max,
    quote_roles: quote.roles
  }));
  assert.deepEqual(persisted[0], {
    logistics_name: "CJPacket Postal",
    shipping_cost_usd_cents: 409,
    estimated_delivery_min_days: 8,
    estimated_delivery_max_days: 15,
    quote_roles: ["cheapest", "fastest", "balanced", "recommended"]
  });
});

test("uses CJ wrapPostage as the quoted amount without adding postage twice", () => {
  assert.equal(quoteCost({ postage: "4.00", remoteFee: "0.50" }), 450);
  assert.equal(quoteCost({ postage: "4.00", remoteFee: "0.50", wrapPostage: "4.75" }), 475);
  assert.equal(quoteCost({ wrapPostage: "4.09", taxesFee: "1.00", clearanceOperationFee: "0.25", tariff: "0.10" }), 544);
  assert.equal(quoteCost({ totalPostageFee: "5.50", wrapPostage: "4.09" }), 550);
});

test("does not invent a freight cost when CJ omits all supported charge fields", () => {
  assert.equal(quoteCost({ cjRespDTO: {}, discountFee: null }), null);
  assert.deepEqual(chooseQuotes([{
    arrivalTime: "8-15",
    channel: { enName: "CJPacket Postal" },
    destArea: { shortCode: "US" },
    cjRespDTO: {}
  }]), []);
});


test("prefers selected warehouse stock and keeps factory inventory as a separate fallback", () => {
  const inventory = { data: { variantInventories: [{
    vid: "V-US",
    inventory: [
      { countryCode: "US", cjInventory: 916, factoryInventory: 0 },
      { countryCode: "CN", cjInventory: 0, factoryInventory: 14481 }
    ]
  }] } };
  const result = resolveFreightOrigins(inventory, "V-US", "US");
  assert.equal(result.ok, true);
  assert.deepEqual(result.origins, [
    { country: "US", source: "warehouse", stock: 916 },
    { country: "CN", source: "factory", stock: 14481 }
  ]);
});

test("uses factory origin when the selected country warehouse has no CJ stock", () => {
  const inventory = { data: { variantInventories: [{
    vid: "V-US",
    inventory: [
      { countryCode: "US", cjInventory: 0, factoryInventory: 0 },
      { countryCode: "CN", cjInventory: 0, factoryInventory: 14481 }
    ]
  }] } };
  const result = resolveFreightOrigins(inventory, "V-US", "US");
  assert.equal(result.ok, true);
  assert.deepEqual(result.origins, [{ country: "CN", source: "factory", stock: 14481 }]);
});

test("selects factory freight only when preferred warehouse has no usable quote", () => {
  const origins = [
    { country: "US", source: "warehouse", stock: 10 },
    { country: "CN", source: "factory", stock: 100 }
  ];
  const rows = [{
    srcArea: { shortCode: "CN" }, destArea: { shortCode: "US" },
    arrivalTime: "8-15", option: { enName: "CJPacket Postal" }, wrapPostage: 4.09
  }];
  const result = selectQuotesByOrigin(rows, "US", origins, chooseQuotes);
  assert.equal(result.origin.country, "CN");
  assert.equal(result.origin.source, "factory");
  assert.equal(result.quotes[0].cost, 409);
});

test("keeps preferred warehouse quote when both warehouse and factory routes exist", () => {
  const origins = [
    { country: "US", source: "warehouse", stock: 10 },
    { country: "CN", source: "factory", stock: 100 }
  ];
  const rows = [
    { srcArea: { shortCode: "US" }, destArea: { shortCode: "US" }, arrivalTime: "3-5", option: { enName: "US Warehouse Route" }, wrapPostage: 5.00 },
    { srcArea: { shortCode: "CN" }, destArea: { shortCode: "US" }, arrivalTime: "8-15", option: { enName: "Factory Route" }, wrapPostage: 4.00 }
  ];
  const result = selectQuotesByOrigin(rows, "US", origins, chooseQuotes);
  assert.equal(result.origin.country, "US");
  assert.equal(result.origin.source, "warehouse");
  assert.equal(result.quotes[0].name, "US Warehouse Route");
});

test("does not invent a freight origin when exact variant inventory is absent", () => {
  const result = resolveFreightOrigins({ data: { variantInventories: [] } }, "MISSING", "US");
  assert.equal(result.ok, false);
  assert.equal(result.error, "cj_variant_inventory_unavailable");
});


test("consolidated order uses warehouse only when every line can ship from it, otherwise common factory origin", () => {
  const first = [
    { country: "US", source: "warehouse", stock: 5 },
    { country: "CN", source: "factory", stock: 100 }
  ];
  const second = [
    { country: "CN", source: "factory", stock: 200 }
  ];
  const common = selectCommonFreightOrigin([first, second]);
  assert.equal(common.country, "CN");
  assert.equal(common.source, "factory");
});

test("consolidated order refuses to mix unrelated origins", () => {
  const first = [{ country: "US", source: "warehouse", stock: 5 }];
  const second = [{ country: "CN", source: "factory", stock: 100 }];
  assert.equal(selectCommonFreightOrigin([first, second]), null);
});


test("prefers an affordable factory route over an over-budget preferred warehouse route", () => {
  const origins = [
    { country: "US", source: "warehouse", stock: 10 },
    { country: "CN", source: "factory", stock: 100 }
  ];
  const rows = [
    { srcArea: { shortCode: "US" }, destArea: { shortCode: "US" }, arrivalTime: "2-3", option: { enName: "Fast US route" }, wrapPostage: 25 },
    { srcArea: { shortCode: "CN" }, destArea: { shortCode: "US" }, arrivalTime: "8-12", option: { enName: "Affordable factory route" }, wrapPostage: 10 }
  ];
  const result = selectQuotesByOrigin(rows, "US", origins, chooseQuotes);
  assert.equal(result.origin.country, "CN");
  assert.equal(result.quotes.length, 1);
  assert.equal(result.quotes[0].cost, 1000);
  assert.equal(result.quotes[0].roles.includes("over_budget_exception"), false);
});

test("shows only the cheapest route as an exception when every origin exceeds $20", () => {
  const origins = [
    { country: "US", source: "warehouse", stock: 10 },
    { country: "CN", source: "factory", stock: 100 }
  ];
  const rows = [
    { srcArea: { shortCode: "US" }, destArea: { shortCode: "US" }, arrivalTime: "2-3", option: { enName: "US express" }, wrapPostage: 25 },
    { srcArea: { shortCode: "CN" }, destArea: { shortCode: "US" }, arrivalTime: "8-12", option: { enName: "CN postal" }, wrapPostage: 22 }
  ];
  const result = selectQuotesByOrigin(rows, "US", origins, chooseQuotes);
  assert.equal(result.origin.country, "CN");
  assert.equal(result.quotes.length, 1);
  assert.equal(result.quotes[0].cost, 2200);
  assert.deepEqual(result.quotes[0].roles, ["cheapest", "over_budget_exception"]);
});

test("rejects extreme freight anomalies above the $100 exception ceiling", () => {
  const rows = [{
    arrivalTime: "1-2", option: { enName: "Suspicious express" },
    destArea: { shortCode: "US" }, srcArea: { shortCode: "CN" },
    totalPostageFee: "4900"
  }];
  assert.deepEqual(chooseQuotes(rows), []);
});
