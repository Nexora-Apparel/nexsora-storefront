"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isReusableCheckoutAttempt } = require("../lib/payments/checkout-service");

const reusable = {
  orderStatus: "pending",
  paymentStatus: "initiated",
  checkoutUrl: "https://checkout.example.invalid/session/123",
  provider: "flutterwave",
  currency: "USD",
  amountMinor: 2500
};

test("checkout replay is reusable only for a pending order with a live persisted HTTPS URL", () => {
  assert.equal(isReusableCheckoutAttempt(reusable), true);
  assert.equal(isReusableCheckoutAttempt({ ...reusable, paymentStatus: "pending" }), true);
});

test("checkout replay rejects paid, terminal, incomplete and insecure attempts", () => {
  for (const attempt of [
    { ...reusable, orderStatus: "paid" },
    { ...reusable, paymentStatus: "successful" },
    { ...reusable, paymentStatus: "failed" },
    { ...reusable, paymentStatus: "cancelled" },
    { ...reusable, checkoutUrl: "" },
    { ...reusable, checkoutUrl: null },
    { ...reusable, checkoutUrl: "http://checkout.example.invalid/session/123" },
    { ...reusable, checkoutUrl: "javascript:alert(1)" },
    null,
    undefined
  ]) {
    assert.equal(isReusableCheckoutAttempt(attempt), false);
  }
});
