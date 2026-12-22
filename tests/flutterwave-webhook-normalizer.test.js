"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { normalizeFlutterwaveV3Webhook } = require("../lib/payments/flutterwave-webhook-normalizer");

test("normalizes standard Flutterwave v3 charge.completed payload", () => {
  assert.deepEqual(normalizeFlutterwaveV3Webhook({
    event: "charge.completed",
    data: { status: "successful", tx_ref: "nxf-example-reference", id: 123456 }
  }), {
    reference: "nxf-example-reference",
    transactionId: "123456",
    shape: "standard"
  });
});

test("normalizes flattened Flutterwave resend-hook CARD_TRANSACTION payload", () => {
  assert.deepEqual(normalizeFlutterwaveV3Webhook({
    "event.type": "CARD_TRANSACTION",
    status: "successful",
    txRef: "nxf-example-reference",
    id: 123456
  }), {
    reference: "nxf-example-reference",
    transactionId: "123456",
    shape: "flattened_resend"
  });
});

test("rejects flattened payload with wrong event or unsuccessful status", () => {
  assert.equal(normalizeFlutterwaveV3Webhook({
    "event.type": "CARD_TRANSACTION",
    status: "failed",
    txRef: "nxf-example-reference",
    id: 123456
  }), null);
  assert.equal(normalizeFlutterwaveV3Webhook({
    "event.type": "OTHER_EVENT",
    status: "successful",
    txRef: "nxf-example-reference",
    id: 123456
  }), null);
});

test("rejects missing identifiers and malformed body shapes", () => {
  assert.equal(normalizeFlutterwaveV3Webhook({
    "event.type": "CARD_TRANSACTION",
    status: "successful",
    txRef: "",
    id: 123456
  }), null);
  assert.equal(normalizeFlutterwaveV3Webhook([]), null);
  assert.equal(normalizeFlutterwaveV3Webhook(null), null);
});
