"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { getProductWithVariants } = require("../lib/cj/product-details");

test("uses the dedicated variant endpoint when product details omit variants", async () => {
  const calls = [];
  const result = await getProductWithVariants({
    pid: "1695001697946439680",
    countryCode: "US",
    request: async path => {
      calls.push(path);
      if (path.startsWith("/product/query?")) return { result: true, data: { pid: "1695001697946439680", productNameEn: "Test product" } };
      return { result: true, data: [{ vid: "v1", variantNameEn: "Black", variantSellPrice: "4.25" }] };
    }
  });
  assert.equal(calls.length, 2);
  assert.match(calls[1], /\/product\/variant\/query\?/);
  assert.match(calls[1], /countryCode=US/);
  assert.equal(result.variants[0].vid, "v1");
});

test("retries variant lookup without warehouse filter when filtered lookup errors", async () => {
  const calls = [];
  const result = await getProductWithVariants({
    productSku: "SKU-123",
    countryCode: "US",
    request: async path => {
      calls.push(path);
      if (path.startsWith("/product/query?")) return { result: true, data: { productSku: "SKU-123" } };
      if (path.includes("countryCode=US")) throw new Error("warehouse_filter_unavailable");
      return { result: true, data: [{ vid: "v2", variantNameEn: "One size" }] };
    }
  });
  assert.equal(calls.length, 3);
  assert.equal(result.variants[0].vid, "v2");
  assert.doesNotMatch(calls[2], /countryCode/);
});

test("keeps variants from product details without an unnecessary second request", async () => {
  let calls = 0;
  const result = await getProductWithVariants({
    pid: "p1",
    request: async () => {
      calls++;
      return { result: true, data: { pid: "p1", variants: [{ vid: "v3" }] } };
    }
  });
  assert.equal(calls, 1);
  assert.equal(result.variants[0].vid, "v3");
});

test("can still return variants when the product details endpoint fails", async () => {
  const result = await getProductWithVariants({
    pid: "p2",
    request: async path => {
      if (path.startsWith("/product/query?")) throw new Error("product_details_unavailable");
      return { result: true, data: [{ vid: "v4" }] };
    }
  });
  assert.equal(result.pid, "p2");
  assert.equal(result.variants[0].vid, "v4");
});


test("uses variantList when variants exists but is empty", async () => {\n  const result = await getProductWithVariants({\n    pid: "p5",\n    request: async () => ({ result: true, data: { pid: "p5", variants: [], variantList: [{ vid: "v5" }] } })\n  });\n  assert.equal(result.variants.length, 1);\n  assert.equal(result.variants[0].vid, "v5");\n});\n
test("uses variantList when variants exists but is empty", async () => {
  const result = await getProductWithVariants({ pid: "p5", request: async () => ({ result: true, data: { pid: "p5", variants: [], variantList: [{ vid: "v5" }] } }) });
  assert.equal(result.variants.length, 1);
  assert.equal(result.variants[0].vid, "v5");
});
