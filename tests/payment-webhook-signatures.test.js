"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const {
  verifyPaystackWebhook,
  verifyPaystackWebhookHeaders,
  getPaystackWebhookDiagnostics,
  verifyFlutterwaveWebhook,
  verifyFlutterwaveV4Webhook
} = require("../lib/payments/provider-adapters");

const rawBody = Buffer.from(JSON.stringify({
  event: "charge.success",
  data: { reference: "nxf-test-reference", id: 987654 }
}));

test("Flutterwave v3 webhook accepts only the exact configured secret hash", () => {
  const env = { FLW_WEBHOOK_SECRET_HASH: "test-webhook-hash-123" };
  assert.equal(verifyFlutterwaveWebhook("test-webhook-hash-123", env), true);
  assert.equal(verifyFlutterwaveWebhook("wrong-webhook-hash", env), false);
  assert.equal(verifyFlutterwaveWebhook("", env), false);
  assert.equal(verifyFlutterwaveWebhook("test-webhook-hash-123", {}), false);
});

test("Paystack legacy signature validates the raw body and rejects tampering", () => {
  const env = { PAYSTACK_SECRET_KEY: "sk_test_fixture_only" };
  const signature = createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex");
  assert.equal(verifyPaystackWebhook(rawBody, signature, env), true);
  assert.equal(verifyPaystackWebhook(rawBody, "0".repeat(128), env), false);
  assert.equal(verifyPaystackWebhook(Buffer.from(rawBody.toString() + " "), signature, env), false);
  assert.equal(verifyPaystackWebhook(rawBody, signature, {}), false);
});

test("Paystack modern signature enforces timestamp window and raw-body HMAC", () => {
  const now = 1_800_000_000;
  const secret = "whsec_test_fixture_only";
  const env = { PAYSTACK_WEBHOOK_SECRET: secret };
  const digest = createHmac("sha512", secret)
    .update(String(now) + ".")
    .update(rawBody)
    .digest("hex");
  const header = "t=" + now + ",v1=" + digest;

  assert.equal(verifyPaystackWebhook(rawBody, header, env, now), true);
  assert.equal(verifyPaystackWebhook(rawBody, header, env, now + 301), false);
  assert.equal(verifyPaystackWebhook(rawBody, "t=" + now + ",v1=" + "f".repeat(128), env, now), false);
  assert.equal(verifyPaystackWebhook(Buffer.from("{}"), header, env, now), false);
});

test("Paystack header diagnostics reject absent raw bodies and invalid signatures", () => {
  const env = { PAYSTACK_SECRET_KEY: "sk_test_fixture_only" };
  const good = createHmac("sha512", env.PAYSTACK_SECRET_KEY).update(rawBody).digest("hex");
  const accepted = getPaystackWebhookDiagnostics(rawBody, { "paystack-signature": good }, env);
  assert.equal(accepted.rawBodyPresent, true);
  assert.equal(accepted.modernSignatureValid, true);

  const rejected = getPaystackWebhookDiagnostics(null, { "paystack-signature": good }, env);
  assert.equal(rejected.rawBodyPresent, false);
  assert.equal(rejected.modernSignatureValid, false);
  assert.equal(verifyPaystackWebhookHeaders(null, { "paystack-signature": good }, env), false);
});

test("Flutterwave v4 HMAC is bound to the exact raw request bytes", () => {
  const secretHash = "test-v4-webhook-secret";
  const env = { FLW_WEBHOOK_SECRET_HASH: secretHash };
  const signature = createHmac("sha256", secretHash).update(rawBody).digest("base64");
  assert.equal(verifyFlutterwaveV4Webhook(rawBody, signature, env), true);
  assert.equal(verifyFlutterwaveV4Webhook(Buffer.from(rawBody.toString() + " "), signature, env), false);
  assert.equal(verifyFlutterwaveV4Webhook(rawBody, signature, {}), false);
});
