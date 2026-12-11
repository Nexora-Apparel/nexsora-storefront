"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { validateCheckoutCustomer } = require("../lib/payments/customer-input");

const valid = {
  email: "Buyer@Example.com", name: "Amina Bello", phone: "+234 801 234 5678",
  shippingAddress: {
    line1: "14 Marina Road", line2: "", city: "Lagos",
    region: "Lagos", postalCode: "100001", countryCode: "ng", countryName: "Nigeria"
  }
};

test("customer and shipping details are normalized", () => {
  const result = validateCheckoutCustomer(valid);
  assert.equal(result.email, "buyer@example.com");
  assert.equal(result.shippingAddress.countryCode, "NG");
  assert.equal(result.shippingAddress.countryName, "Nigeria");
  assert.equal(result.shippingAddress.line2, "");
});

test("required customer and address fields are enforced", () => {
  assert.throws(() => validateCheckoutCustomer({ ...valid, email: "" }), /Email is required/);
  assert.throws(() => validateCheckoutCustomer({ ...valid, name: " " }), /Full name is invalid/);
  assert.throws(() => validateCheckoutCustomer({ ...valid, shippingAddress: { ...valid.shippingAddress, countryName: "" } }), /Country name is required/);
  assert.throws(() => validateCheckoutCustomer({ ...valid, phone: "123" }), /Phone number is invalid/);
  assert.throws(() => validateCheckoutCustomer({ ...valid, shippingAddress: { ...valid.shippingAddress, line1: "" } }), /Address line 1 is required/);
  assert.throws(() => validateCheckoutCustomer({ ...valid, shippingAddress: { ...valid.shippingAddress, city: "" } }), /City is required/);
});

test("country must be a two-letter ISO code", () => {
  assert.throws(() => validateCheckoutCustomer({
    ...valid, shippingAddress: { ...valid.shippingAddress, countryCode: "NGA" }
  }), /Country is invalid/);
  assert.throws(() => validateCheckoutCustomer({
    ...valid, shippingAddress: { ...valid.shippingAddress, countryCode: "1!" }
  }), /ISO alpha-2/);
});

test("invalid email, control characters, and overlong fields are rejected", () => {
  assert.throws(() => validateCheckoutCustomer({ ...valid, email: "not-an-email" }), /Email is invalid/);
  assert.throws(() => validateCheckoutCustomer({
    ...valid, shippingAddress: { ...valid.shippingAddress, city: "Lagos\n<script>" }
  }), /City is invalid/);
  assert.throws(() => validateCheckoutCustomer({
    ...valid, shippingAddress: { ...valid.shippingAddress, line1: "x".repeat(181) }
  }), /Address line 1 is invalid/);
});
