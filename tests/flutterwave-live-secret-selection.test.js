"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getFlutterwaveSecret,
  getFlutterwaveWebhookSecretHash,
  verifyFlutterwaveWebhook
} = require("../lib/payments/provider-adapters");

test("Flutterwave live mode selects only the live API key and webhook hash", () => {
  const env = {
    FLW_USE_LIVE_KEY: "true",
    FLW_LIVE_SECRET_KEY: "flw_live_fixture_only",
    FLW_SECRET_KEY: "flw_test_fixture_only",
    FLW_LIVE_WEBHOOK_SECRET_HASH: "live-webhook-fixture",
    FLW_WEBHOOK_SECRET_HASH: "test-webhook-fixture"
  };

  assert.equal(getFlutterwaveSecret(env), "flw_live_fixture_only");
  assert.equal(getFlutterwaveWebhookSecretHash(env), "live-webhook-fixture");
  assert.equal(verifyFlutterwaveWebhook("live-webhook-fixture", env), true);
  assert.equal(verifyFlutterwaveWebhook("test-webhook-fixture", env), false);
});

test("Flutterwave test mode selects only the test API key and webhook hash", () => {
  const env = {
    FLW_USE_LIVE_KEY: "false",
    FLW_LIVE_SECRET_KEY: "flw_live_fixture_only",
    FLW_SECRET_KEY: "flw_test_fixture_only",
    FLW_LIVE_WEBHOOK_SECRET_HASH: "live-webhook-fixture",
    FLW_WEBHOOK_SECRET_HASH: "test-webhook-fixture"
  };

  assert.equal(getFlutterwaveSecret(env), "flw_test_fixture_only");
  assert.equal(getFlutterwaveWebhookSecretHash(env), "test-webhook-fixture");
  assert.equal(verifyFlutterwaveWebhook("test-webhook-fixture", env), true);
  assert.equal(verifyFlutterwaveWebhook("live-webhook-fixture", env), false);
});

test("Flutterwave live mode fails closed when the live webhook hash is missing", () => {
  const env = {
    FLW_USE_LIVE_KEY: "true",
    FLW_WEBHOOK_SECRET_HASH: "test-webhook-fixture"
  };

  assert.equal(getFlutterwaveWebhookSecretHash(env), null);
  assert.equal(verifyFlutterwaveWebhook("test-webhook-fixture", env), false);
});
