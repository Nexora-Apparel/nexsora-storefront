"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { inventoryRows, summarizeInventory, fetchVariantInventory } = require("../lib/cj/inventory");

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

test("factory-only inventory is available for factory sourcing within the store delivery window", () => {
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
    supplierAvailable: true,
    fulfillmentMode: "factory_sourcing"
  });
});

test("CJ-managed warehouse inventory is supplierAvailable and source totals remain separate", () => {
  const summary = summarizeInventory([
    { areaEn: "US Warehouse", countryCode: "US", totalInventoryNum: 36, cjInventoryNum: 36, factoryInventoryNum: 0 },
    { areaEn: "China Warehouse", countryCode: "CN", totalInventoryNum: 20, cjInventoryNum: 5, factoryInventoryNum: 15 }
  ]);
  assert.equal(summary.totalQuantity, 56);
  assert.equal(summary.cjQuantity, 41);
  assert.equal(summary.factoryQuantity, 15);
  assert.equal(summary.country, null);
  assert.equal(summary.warehouseName, "US Warehouse, China Warehouse");
  assert.equal(summary.supplierAvailable, true);
});

test("missing totalInventoryNum safely falls back to the two inventory sources", () => {
  const summary = summarizeInventory([{ cjInventoryNum: 3, factoryInventoryNum: 7 }]);
  assert.equal(summary.totalQuantity, 10);
});

test("empty inventory response is rejected instead of overwriting saved stock with zero", () => {
  assert.throws(() => summarizeInventory([]), /cj_variant_inventory_not_returned/);
});


test("inventory lookup prefers the exact variant SKU and records its source", async () => {
  const calls = [];
  const result = await fetchVariantInventory({
    supplier_variant_sku: "CJJT195433947UF",
    supplier_variant_id: "2509290831161602000"
  }, {
    request: async path => {
      calls.push(path);
      return {
        result: true,
        data: [{ areaEn: "China Warehouse", countryCode: "CN", totalInventoryNum: 5576, cjInventoryNum: 0, factoryInventoryNum: 5576 }]
      };
    },
    wait: async () => { throw new Error("fallback should not run"); }
  });
  assert.deepEqual(calls, ["/product/stock/queryBySku?sku=CJJT195433947UF"]);
  assert.equal(result.source, "variant_sku");
  assert.equal(summarizeInventory(result.rows).supplierAvailable, true);
});

test("inventory lookup falls back to exact variant ID after SKU lookup failure", async () => {
  const calls = [];
  const waits = [];
  const result = await fetchVariantInventory({
    supplier_variant_sku: "CJJT195433947UF",
    supplier_variant_id: "2509290831161602000"
  }, {
    request: async path => {
      calls.push(path);
      if (path.startsWith("/product/stock/queryBySku")) throw new Error("cj_api_request_failed");
      return { result: true, data: [{ vid: "2509290831161602000", cjInventoryNum: 12, factoryInventoryNum: 0, totalInventoryNum: 12 }] };
    },
    wait: async ms => { waits.push(ms); }
  });
  assert.deepEqual(calls, [
    "/product/stock/queryBySku?sku=CJJT195433947UF",
    "/product/stock/queryByVid?vid=2509290831161602000"
  ]);
  assert.deepEqual(waits, [1200]);
  assert.equal(result.source, "variant_id");
});

test("inventory lookup does not retry a missing or rejected CJ credential", async () => {
  let calls = 0;
  await assert.rejects(() => fetchVariantInventory({
    supplier_variant_sku: "CJJT195433947UF",
    supplier_variant_id: "2509290831161602000"
  }, {
    request: async () => { calls += 1; throw new Error("cj_authentication_failed"); },
    wait: async () => { throw new Error("wait should not run"); }
  }), /cj_authentication_failed/);
  assert.equal(calls, 1);
});

test("inventory lookup uses variant ID when no valid exact SKU is stored", async () => {
  const calls = [];
  const result = await fetchVariantInventory({
    supplier_variant_sku: null,
    supplier_variant_id: "2509290831161602000"
  }, {
    request: async path => {
      calls.push(path);
      return { result: true, data: [{ vid: "2509290831161602000", cjInventoryNum: 0, factoryInventoryNum: 7 }] };
    }
  });
  assert.deepEqual(calls, ["/product/stock/queryByVid?vid=2509290831161602000"]);
  assert.equal(result.source, "variant_id");
});
