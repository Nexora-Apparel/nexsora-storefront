"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createFlutterwaveTestReplayHandler } = require("../lib/handlers/admin/payments/flutterwave-test-replay-core");

function response() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.body = value; return this; }
  };
}

test("Flutterwave test replay is owner-only and preview-only", async () => {
  let called = false;
  const handler = createFlutterwaveTestReplayHandler({
    requireAdmin: async () => ({ role: "staff" }),
    fetchImpl: async () => { called = true; return { ok: true, status: 200, json: async () => ({ status: "success" }) }; },
    env: { VERCEL_ENV: "preview", FLW_SECRET_KEY: "FLWSECK_TEST-example" }
  });
  const res = response();
  await handler({ method: "POST" }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(called, false);
});

test("Flutterwave test replay refuses production and live mode", async () => {
  for (const env of [
    { VERCEL_ENV: "production", FLW_SECRET_KEY: "FLWSECK_TEST-example" },
    { VERCEL_ENV: "preview", FLW_USE_LIVE_KEY: "true", FLW_SECRET_KEY: "FLWSECK_TEST-example" }
  ]) {
    const handler = createFlutterwaveTestReplayHandler({
      requireAdmin: async () => ({ role: "owner" }),
      fetchImpl: async () => { throw new Error("must not call provider"); },
      env
    });
    const res = response();
    await handler({ method: "POST" }, res);
    assert.equal(res.statusCode, 404);
  }
});

test("Flutterwave test replay sends only the fixed transaction using Preview test secret", async () => {
  let request;
  const handler = createFlutterwaveTestReplayHandler({
    requireAdmin: async () => ({ role: "owner" }),
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, status: 200, json: async () => ({ status: "success" }) };
    },
    env: { VERCEL_ENV: "preview", FLW_SECRET_KEY: "FLWSECK_TEST-example" }
  });
  const res = response();
  await handler({ method: "POST" }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.transactionId, "10690323");
  assert.equal(request.url, "https://api.flutterwave.com/v3/transactions/10690323/resend-hook?wait=1");
  assert.equal(request.options.headers.Authorization, "Bearer FLWSECK_TEST-example");
  assert.equal(JSON.stringify(res.body).includes("FLWSECK_TEST-example"), false);
});

test("Flutterwave test replay rejects a non-test credential and provider failure", async () => {
  const missing = createFlutterwaveTestReplayHandler({
    requireAdmin: async () => ({ role: "owner" }),
    fetchImpl: async () => { throw new Error("must not call provider"); },
    env: { VERCEL_ENV: "preview", FLW_SECRET_KEY: "FLWSECK-live-example" }
  });
  const first = response();
  await missing({ method: "POST" }, first);
  assert.equal(first.statusCode, 503);

  const failed = createFlutterwaveTestReplayHandler({
    requireAdmin: async () => ({ role: "owner" }),
    fetchImpl: async () => ({ ok: false, status: 403, json: async () => ({ status: "error" }) }),
    env: { VERCEL_ENV: "preview", FLW_SECRET_KEY: "FLWSECK_TEST-example" }
  });
  const second = response();
  await failed({ method: "POST" }, second);
  assert.equal(second.statusCode, 502);
  assert.equal(second.body.providerHttpStatus, 403);
});
