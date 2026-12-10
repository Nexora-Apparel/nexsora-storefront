"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { validateCartInput, calculateAuthoritativeLines } = require("../lib/payments/order-pricing");

const productId = "11111111-1111-4111-8111-111111111111";
const variantId = "22222222-2222-4222-8222-222222222222";
const catalogue = [{
  id: productId, name: "Portable Blender", slug: "portable-blender",
  publish_status: "published", stock_status: "in-stock", price_usd_cents: 2500,
  variants: []
}];

test("cart input accepts identifiers and quantities only", () => {
  assert.deepEqual(validateCartInput([{ productId, quantity: 2 }]), [{ productId, variantId: null, quantity: 2 }]);
});

test("order subtotal is calculated from catalogue price, not browser price", () => {
  const result = calculateAuthoritativeLines([{ productId, quantity: 3, price: 1 }], catalogue);
  assert.equal(result.subtotalUsdCents, 7500);
  assert.equal(result.lines[0].unitPriceUsdCents, 2500);
  assert.equal(result.lines[0].lineTotalUsdCents, 7500);
});

test("variant price and availability come from catalogue snapshot", () => {
  const rows = [{ ...catalogue[0], variants: [{
    id: variantId, label: "Large", sku: "BLEND-L", priceUsdCents: 3200, stockStatus: "in-stock"
  }] }];
  const result = calculateAuthoritativeLines([{ productId, variantId, quantity: 2 }], rows);
  assert.equal(result.subtotalUsdCents, 6400);
  assert.equal(result.lines[0].variantLabel, "Large");
  assert.equal(result.lines[0].variantSku, "BLEND-L");
});

test("unpublished, missing, and out-of-stock items are rejected", () => {
  assert.throws(() => calculateAuthoritativeLines([{ productId, quantity: 1 }], []), /unavailable/);
  assert.throws(() => calculateAuthoritativeLines([{ productId, quantity: 1 }], [{ ...catalogue[0], publish_status: "draft" }]), /unavailable/);
  assert.throws(() => calculateAuthoritativeLines([{ productId, quantity: 1 }], [{ ...catalogue[0], stock_status: "out-of-stock" }]), /out of stock/);
});

test("invalid variants, duplicate lines, and unsafe quantities are rejected", () => {
  assert.throws(() => validateCartInput([{ productId, variantId: "not-a-uuid", quantity: 1 }]), /invalid/);
  const catalogueWithVariant = [{ ...catalogue[0], variants: [{ id: variantId, label: "Large", priceUsdCents: 3200, stockStatus: "in-stock" }] }];
  const missingVariantId = "33333333-3333-4333-8333-333333333333";
  assert.throws(() => calculateAuthoritativeLines([{ productId, variantId: missingVariantId, quantity: 1 }], catalogueWithVariant), /option is unavailable/);
  assert.throws(() => validateCartInput([{ productId, quantity: 1 }, { productId, quantity: 2 }]), /duplicate/);
  assert.throws(() => validateCartInput([{ productId, quantity: 100 }]), /between 1 and 99/);
  assert.throws(() => validateCartInput([{ productId: "not-a-uuid", quantity: 1 }]), /invalid/);
});

test("invalid catalogue prices and integer overflow are rejected", () => {
  assert.throws(() => calculateAuthoritativeLines([{ productId, quantity: 1 }], [{ ...catalogue[0], price_usd_cents: 0 }]), /invalid catalogue price/);
  assert.throws(() => calculateAuthoritativeLines([{ productId, quantity: 99 }], [{ ...catalogue[0], price_usd_cents: 2147483647 }]), /exceeds supported limits/);
});
