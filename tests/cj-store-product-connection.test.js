"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  EXPECTED_PRODUCT_ID, EXPECTED_CJ_PRODUCT_ID, EXPECTED_VARIANTS,
  buildStoreProductPayload, buildStoreVariantPayload, validateConnectionRows
} = require("../lib/cj/store-product-connection");

const product = {
  id: EXPECTED_PRODUCT_ID, name: "Portable USB Rechargeable Water Dispenser Pump",
  description: "Dispenser description", price_usd_cents: 2999,
  dsers_sku: "NXS-TEST123",
  variants: [
    { id: "89cee13a-535d-4db1-821c-b88c720bec1a", label: "White", priceUsdCents: 2999 },
    { id: "28642f55-b22c-4200-bfbf-bf467569819a", label: "Dark Grey", priceUsdCents: 2999 }
  ]
};
const image = "https://example.com/dispenser.jpg";

test("builds CJ store product payload using NEXSORA's saved product and HTTPS image", () => {
  const payload = buildStoreProductPayload(product, image);
  assert.equal(payload.id, EXPECTED_PRODUCT_ID);
  assert.equal(payload.priceMin, 29.99);
  assert.equal(payload.priceMax, 29.99);
  assert.equal(payload.priceCurrency, "USD");
});
test("registers exactly the two expected store variants with stable SKUs", () => {
  const rows = buildStoreVariantPayload(product, image);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].sku, "NXS-TEST123-WHITE");
  assert.equal(rows[1].sku, "NXS-TEST123-DARK-GREY");
  assert.ok(rows.every(row => row.productId === EXPECTED_PRODUCT_ID && row.weight === 270));
});
test("rejects unexpected or mismatched store variants", () => {
  assert.throws(() => buildStoreVariantPayload({ ...product, variants: [product.variants[0]] }, image), /cj_store_variants_invalid/);
  assert.throws(() => buildStoreProductPayload({ ...product, id: "wrong" }, image), /cj_store_product_payload_invalid/);
});
test("verifies CJ connection only when both exact CJ/store variant pairs match", () => {
  const rows = [
    { platformProductId: EXPECTED_PRODUCT_ID, platformVariantId: "89cee13a-535d-4db1-821c-b88c720bec1a", cjProductId: EXPECTED_CJ_PRODUCT_ID, cjVariantId: "1528953811564507136" },
    { platformProductId: EXPECTED_PRODUCT_ID, platformVariantId: "28642f55-b22c-4200-bfbf-bf467569819a", cjProductId: EXPECTED_CJ_PRODUCT_ID, cjVariantId: "1528953811568701440" }
  ];
  const expected = [
    { platformProductId: EXPECTED_PRODUCT_ID, platformVariantId: "89cee13a-535d-4db1-821c-b88c720bec1a", cjVariantId: "1528953811564507136" },
    { platformProductId: EXPECTED_PRODUCT_ID, platformVariantId: "28642f55-b22c-4200-bfbf-bf467569819a", cjVariantId: "1528953811568701440" }
  ];
  assert.equal(validateConnectionRows(rows, expected), true);
  assert.equal(validateConnectionRows(rows.slice(0, 1), expected), false);
  assert.equal(validateConnectionRows(rows.map(row => ({ ...row, cjProductId: "wrong" })), expected), false);
});
