"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { inventoryRows, summarizeInventory } = require("../lib/cj/inventory");

test("inventory envelope must be successful and contain warehouse rows", () => {
  assert.deepEqual(inventoryRows({ result: false, data: [] }), []);
  assert.deepEqual(inventoryRows({ result: true, data: null }), []);
  assert.deepEqual(inventoryRows({ result: true, data: [{ vid: "123" }] }, "456"), []);
});

test("variant-ID lookup filters out rows belonging to another variant", () => {
  const rows = inventoryRows({
    result: true,
    data: [
      { vid: "1234567890123456789", areaEn: "China Warehouse", totalInventoryNum: 10 },
      { vid: "9999999999999999999", areaEn: "US Warehouse", totalInventoryNum: 50 }
    ]
  }, "1234567890123456789");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].totalInventoryNum, 10);
});

test("exact SKU lookup accepts warehouse rows without a vid field", () => {
  const rows = inventoryRows({
    result: true,
    data: [{ areaEn: "China Warehouse", countryCode: "CN", totalInventoryNum: 5576 }]
  });
  assert.equal(rows.length, 1);
});

test("factory-only inventory is never reported as CJ-dispatchable stock", () => {
  const summary = summarizeInventory([{
    areaEn: "China Warehouse",
    countryCode: "CN",
    totalInventoryNum: 5576,
    cjInventoryNum: 0,
    factoryInventoryNum: 5576
  }]);
  assert.deepEqual(summary, {
    totalQuantity: 5576,
    cjQuantity: 0,
    factoryQuantity: 5576,
    country: "CN",
    warehouseName: "China Warehouse",
    dispatchable: false
  });
});

test("CJ-managed warehouse inventory is dispatchable and source totals remain separate", () => {
  const summary = summarizeInventory([
    { areaEn: "US Warehouse", countryCode: "US", totalInventoryNum: 36, cjInventoryNum: 36, factoryInventoryNum: 0 },
    { areaEn: "China Warehouse", countryCode: "CN", totalInventoryNum: 20, cjInventoryNum: 5, factoryInventoryNum: 15 }
  ]);
  assert.equal(summary.totalQuantity, 56);
  assert.equal(summary.cjQuantity, 41);
  assert.equal(summary.factoryQuantity, 15);
  assert.equal(summary.country, null);
  assert.equal(summary.warehouseName, "US Warehouse, China Warehouse");
  assert.equal(summary.dispatchable, true);
});

test("missing totalInventoryNum safely falls back to the two inventory sources", () => {
  const summary = summarizeInventory([{ cjInventoryNum: 3, factoryInventoryNum: 7 }]);
  assert.equal(summary.totalQuantity, 10);
});

test("empty inventory response is rejected instead of overwriting saved stock with zero", () => {
  assert.throws(() => summarizeInventory([]), /cj_variant_inventory_not_returned/);
});
