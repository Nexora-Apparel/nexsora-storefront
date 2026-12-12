"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const handler = require("../lib/handlers/config");

test("checkout status names every enabled Preview sandbox provider and currency", async () => {
  const keys = [
    "VERCEL_ENV", "NEXSORA_PREVIEW_SANDBOX_CHECKOUT", "PAYSTACK_PUBLIC_KEY", "PAYSTACK_SECRET_KEY",
    "PAYSTACK_WEBHOOK_SECRET", "NEXSORA_PREVIEW_FLUTTERWAVE_SANDBOX",
    "FLW_SECRET_KEY", "FLW_WEBHOOK_SECRET_HASH", "FLW_API_VERSION",
    "NEXSORA_CHECKOUT_READY", "NEXSORA_ORDER_CREATION_READY"
  ];
  const previous = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
  try {
    Object.assign(process.env, {
      VERCEL_ENV: "preview",
      NEXSORA_PREVIEW_SANDBOX_CHECKOUT: "true",
      PAYSTACK_PUBLIC_KEY: "pk_test_unit123",
      PAYSTACK_SECRET_KEY: "sk_test_unit123",
      PAYSTACK_WEBHOOK_SECRET: "paystack-webhook",
      NEXSORA_PREVIEW_FLUTTERWAVE_SANDBOX: "true",
      FLW_SECRET_KEY: "FLWSECK_TEST-unit123",
      FLW_WEBHOOK_SECRET_HASH: "flutterwave-webhook"
    });
    const response = {
      headers: {},
      setHeader(name, value) { this.headers[name] = value; },
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };
    await handler({ query: { resource: "checkout-status" } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.body.testMode, true);
    assert.match(response.body.message, /Paystack \(NGN\)/);
    assert.match(response.body.message, /Flutterwave \(USD\)/);
    assert.doesNotMatch(response.body.message, /only/i);
  } finally {
    for (const key of keys) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
});
