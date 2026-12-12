"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { fingerprint, logWebhookEvent } = require("../lib/payments/webhook-observability");

test("fingerprints are stable, truncated, and do not expose source identifiers", () => {
  const reference = "nxf-private-reference-123";
  const value = fingerprint(reference);
  assert.match(value, /^[a-f0-9]{16}$/);
  assert.equal(fingerprint(reference), value);
  assert.notEqual(value, reference);
  assert.equal(fingerprint(""), null);
});

test("webhook logs contain only allowlisted metadata and fingerprints", () => {
  const original = console.info;
  let captured;
  console.info = (...args) => { captured = args; };
  try {
    logWebhookEvent("payment_webhook_reconciled", {
      provider: "flutterwave",
      reference: "nxf-private-reference-123",
      transactionId: "10670051",
      outcome: "verified",
      duplicate: true,
      reason: "not-logged-for-success"
    });
  } finally {
    console.info = original;
  }
  assert.equal(captured[0], "payment_webhook");
  const serialized = JSON.stringify(captured[1]);
  assert.equal(captured[1].event, "payment_webhook_reconciled");
  assert.equal(captured[1].provider, "flutterwave");
  assert.equal(captured[1].outcome, "verified");
  assert.equal(captured[1].duplicate, true);
  assert.equal(serialized.includes("nxf-private-reference-123"), false);
  assert.equal(serialized.includes("10670051"), false);
});
