const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync(require.resolve("../src/lib/cart.js"), "utf8")
  .replace(/^export function /gm, "function ");
const sandbox = { module: { exports: {} } };
vm.runInNewContext(source + "\nmodule.exports = { normalizeCart, addToCart, updateCartQuantity, getCartLinePrice, calculateCartSubtotal };", sandbox);
const { normalizeCart, addToCart, updateCartQuantity, getCartLinePrice, calculateCartSubtotal } = sandbox.module.exports;

const catalogue = [
  { id: "product-a", active: true, priceUsdCents: 1200, stockStatus: "in-stock", variants: [
    { id: "variant-small", label: "Small", priceUsdCents: 1200, stockStatus: "in-stock" },
    { id: "variant-large", label: "Large", priceUsdCents: 1800, stockStatus: "in-stock" }
  ] },
  { id: "product-b", active: true, priceUsdCents: 900, stockStatus: "in-stock", variants: [] }
];

test("cart keeps distinct variants as separate lines", () => {
  const cart = addToCart(addToCart([], "product-a", 1, "variant-small"), "product-a", 2, "variant-large");
  assert.equal(cart.length, 2);
  assert.equal(cart[0].variantId, "variant-small");
  assert.equal(cart[1].variantId, "variant-large");
});

test("normalization merges only matching product and variant IDs", () => {
  const cart = normalizeCart([
    { productId: "product-a", variantId: "variant-small", quantity: 2 },
    { productId: "product-a", variantId: "variant-small", quantity: 3 },
    { productId: "product-a", variantId: "variant-large", quantity: 1 }
  ]);
  assert.equal(cart.length, 2);
  assert.equal(cart.find(item => item.variantId === "variant-small").quantity, 5);
});

test("variant price comes from catalogue, never a cart-supplied price", () => {
  const item = { productId: "product-a", variantId: "variant-large", quantity: 2, priceUsdCents: 1 };
  const line = getCartLinePrice(item, catalogue);
  assert.equal(line.priceUsdCents, 1800);
  assert.equal(calculateCartSubtotal([item], catalogue), 3600);
  assert.equal(Object.hasOwn(normalizeCart([item])[0], "priceUsdCents"), false);
});

test("products without variants retain their base product price", () => {
  const item = { productId: "product-b", quantity: 3 };
  assert.equal(getCartLinePrice(item, catalogue).priceUsdCents, 900);
  assert.equal(calculateCartSubtotal([item], catalogue), 2700);
});

test("removed variants cannot be priced and unavailable variants are excluded from subtotal", () => {
  const stale = { productId: "product-a", variantId: "removed-variant", quantity: 1 };
  assert.equal(getCartLinePrice(stale, catalogue), null);
  const unavailableCatalogue = [{ ...catalogue[0], variants: [{ id: "variant-small", label: "Small", priceUsdCents: 1200, stockStatus: "out-of-stock" }] }];
  const unavailable = { productId: "product-a", variantId: "variant-small", quantity: 1 };
  assert.equal(getCartLinePrice(unavailable, unavailableCatalogue).available, false);
  assert.equal(calculateCartSubtotal([unavailable], unavailableCatalogue), 0);
});

test("quantity changes and removal target the selected variant only", () => {
  const cart = [
    { productId: "product-a", variantId: "variant-small", quantity: 1 },
    { productId: "product-a", variantId: "variant-large", quantity: 2 }
  ];
  const updated = updateCartQuantity(cart, "product-a", 4, "variant-large");
  assert.equal(updated.find(item => item.variantId === "variant-small").quantity, 1);
  assert.equal(updated.find(item => item.variantId === "variant-large").quantity, 4);
  assert.equal(updateCartQuantity(updated, "product-a", 0, "variant-small").length, 1);
});
