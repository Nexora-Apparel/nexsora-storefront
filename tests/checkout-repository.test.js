"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCheckoutRepository } = require("../lib/payments/checkout-repository");

test("catalogue lookup only queries server catalogue by UUID list", async () => {
  let query;
  const sql = async (strings, ...values) => {
    query = { text: strings.join("?"), values };
    return [{ id: "product-1" }];
  };
  const repository = createCheckoutRepository(sql);
  const result = await repository.getCatalogueRows(["11111111-1111-4111-8111-111111111111"]);
  assert.equal(result.length, 1);
  assert.match(query.text, /FROM products/);
  assert.deepEqual(query.values[0], ["11111111-1111-4111-8111-111111111111"]);
});

test("idempotency lookup returns the existing order and payment attempt", async () => {
  const sql = async () => [{ orderId: "o1", paymentAttemptId: "p1" }];
  const repository = createCheckoutRepository(sql);
  assert.deepEqual(await repository.findByIdempotencyKey("checkout-session-123456"), {
    orderId: "o1", paymentAttemptId: "p1"
  });
});

test("create order persists order, line snapshots and payment attempt in one SQL statement", async () => {
  let query;
  const sql = async (strings, ...values) => {
    query = { text: strings.join("?"), values };
    return [{ orderId: "o1", paymentAttemptId: "p1", providerReference: "nxf-12345678", itemCount: 1 }];
  };
  const repository = createCheckoutRepository(sql);
  const result = await repository.createPendingOrder({
    orderNumber: "NX-20261210-ABCDEF1234",
    customer: { email: "buyer@example.com", name: "Buyer", shippingAddress: { countryCode: "NG" } },
    lines: [{
      productId: "11111111-1111-4111-8111-111111111111",
      productName: "Product", productSlug: "product",
      unitPriceUsdCents: 1000, quantity: 1, lineTotalUsdCents: 1000,
      variantId: null, variantLabel: null, variantSku: null
    }],
    subtotalUsdCents: 1000, shippingUsdCents: 0, taxUsdCents: 0, totalUsdCents: 1000,
    paymentCurrency: "USD", paymentSubtotalMinor: 1000, paymentShippingMinor: 0,
    paymentTaxMinor: 0, paymentTotalMinor: 1000, fxSnapshot: null,
    shippingPolicyVersion: "ship-v1", taxPolicyVersion: "tax-v1",
    provider: "flutterwave", idempotencyKey: "checkout-session-123456"
  });
  assert.equal(result.orderId, "o1");
  assert.match(query.text, /WITH new_order AS/);
  assert.match(query.text, /INSERT INTO order_items/);
  assert.match(query.text, /INSERT INTO payment_attempts/);
  assert.equal(query.values.includes("checkout-session-123456"), true);
});
