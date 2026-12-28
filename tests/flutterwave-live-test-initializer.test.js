"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { initializeFlutterwaveLiveTestPayment } = require("../lib/payments/provider-adapters");

const baseEnv = {
  NEXSORA_FLW_LIVE_TEST_LANE_ENABLED: "true",
  NEXSORA_CHECKOUT_READY: "false",
  NEXSORA_ORDER_CREATION_READY: "false",
  FLW_USE_LIVE_KEY: "true",
  FLW_API_VERSION: "v3",
  FLW_LIVE_SECRET_KEY: "live-secret-for-unit-test"
};

test("isolated initializer fails closed when test lane is disabled", async () => {
  await assert.rejects(initializeFlutterwaveLiveTestPayment({
    amountMinor: 10, email: "buyer@example.com", reference: "nxflt-0123456789abcdef0123456789abcdef",
    callbackUrl: "https://shopnexsora.store/"
  }, { ...baseEnv, NEXSORA_FLW_LIVE_TEST_LANE_ENABLED: "false" }), /test lane is disabled/);
});

test("isolated initializer refuses non-live credentials and public checkout overlap", async () => {
  const input = { amountMinor: 10, email: "buyer@example.com", reference: "nxflt-0123456789abcdef0123456789abcdef", callbackUrl: "https://shopnexsora.store/" };
  await assert.rejects(initializeFlutterwaveLiveTestPayment(input, { ...baseEnv, FLW_USE_LIVE_KEY: "false" }), error => error.code === "FLW_LIVE_MODE_DISABLED");
  await assert.rejects(initializeFlutterwaveLiveTestPayment(input, { ...baseEnv, NEXSORA_CHECKOUT_READY: "true" }), /normal checkout is enabled/);
  await assert.rejects(initializeFlutterwaveLiveTestPayment({ ...input, amountMinor: 11 }, baseEnv), /exactly USD 0.10/);
});

test("isolated initializer calls Flutterwave v3 for exactly USD 0.10 without changing global gates", async () => {
  const originalFetch = global.fetch;
  let request;
  global.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return { ok: true, json: async () => ({ status: "success", data: { link: "https://checkout.flutterwave.com/pay/test" } }) };
  };
  try {
    const result = await initializeFlutterwaveLiveTestPayment({
      amountMinor: 10, email: "buyer@example.com",
      reference: "nxflt-0123456789abcdef0123456789abcdef",
      callbackUrl: "https://shopnexsora.store/"
    }, baseEnv);
    assert.equal(result.checkoutUrl, "https://checkout.flutterwave.com/pay/test");
    assert.equal(request.url, "https://api.flutterwave.com/v3/payments");
    assert.equal(request.body.amount, "0.10");
    assert.equal(request.body.currency, "USD");
    assert.equal(request.body.tx_ref, "nxflt-0123456789abcdef0123456789abcdef");
    assert.equal(request.options.headers.Authorization, "Bearer live-secret-for-unit-test");
    assert.equal(baseEnv.NEXSORA_CHECKOUT_READY, "false");
    assert.equal(baseEnv.NEXSORA_ORDER_CREATION_READY, "false");
  } finally {
    global.fetch = originalFetch;
  }
});

test("provider initialization failures expose safe diagnostic codes without leaking provider payloads", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false, status: 401,
    json: async () => ({ status: "error", message: "private provider response text" })
  });
  try {
    await assert.rejects(initializeFlutterwaveLiveTestPayment({
      amountMinor: 10, email: "buyer@example.com",
      reference: "nxflt-0123456789abcdef0123456789abcdef",
      callbackUrl: "https://shopnexsora.store/"
    }, baseEnv), error => {
      assert.equal(error.code, "PROVIDER_AUTH_REJECTED");
      assert.equal(error.httpStatus, 401);
      assert.equal(error.providerStatus, "error");
      assert.doesNotMatch(error.message, /private provider response text/);
      return true;
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test("Flutterwave 400 responses are classified without logging provider response text", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false, status: 400,
    json: async () => ({ status: "error", message: "The merchant currency is not enabled for this account" })
  });
  try {
    await assert.rejects(initializeFlutterwaveLiveTestPayment({
      amountMinor: 10, email: "buyer@example.com",
      reference: "nxflt-0123456789abcdef0123456789abcdef",
      callbackUrl: "https://shopnexsora.store/"
    }, baseEnv), error => {
      assert.equal(error.code, "PROVIDER_HTTP_ERROR");
      assert.equal(error.httpStatus, 400);
      assert.equal(error.providerErrorCategory, "merchant_configuration_rejected");
      assert.doesNotMatch(error.message, /merchant currency|account/);
      return true;
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test("Flutterwave callback URL rejection has a distinct safe diagnostic category", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false, status: 400,
    json: async () => ({ status: "error", message: "Invalid redirect_url" })
  });
  try {
    await assert.rejects(initializeFlutterwaveLiveTestPayment({
      amountMinor: 10, email: "buyer@example.com",
      reference: "nxflt-0123456789abcdef0123456789abcdef",
      callbackUrl: "https://shopnexsora.store/"
    }, baseEnv), error => {
      assert.equal(error.providerErrorCategory, "callback_url_rejected");
      return true;
    });
  } finally {
    global.fetch = originalFetch;
  }
});

test("missing live secret has a stable safe diagnostic code", async () => {
  await assert.rejects(initializeFlutterwaveLiveTestPayment({
    amountMinor: 10, email: "buyer@example.com",
    reference: "nxflt-0123456789abcdef0123456789abcdef",
    callbackUrl: "https://shopnexsora.store/"
  }, { ...baseEnv, FLW_LIVE_SECRET_KEY: "" }), error => {
    assert.equal(error.code, "FLW_LIVE_SECRET_MISSING");
    return true;
  });
});

test("Flutterwave reference reconciliation is read-only and returns sanitized transaction fields", async () => {
  const { verifyFlutterwaveTransactionByReference } = require("../lib/payments/provider-adapters");
  const originalFetch = global.fetch;
  let requestedUrl;
  global.fetch = async url => {
    requestedUrl = String(url);
    return { ok: true, status: 200, json: async () => ({
      status: "success", data: {
        id: 987654321, tx_ref: "nxflt-0123456789abcdef0123456789abcdef",
        status: "successful", amount: "0.10", currency: "USD",
        customer: { email: "private@example.com" }
      }
    }) };
  };
  try {
    const result = await verifyFlutterwaveTransactionByReference(
      "nxflt-0123456789abcdef0123456789abcdef", baseEnv
    );
    assert.match(requestedUrl, /verify_by_reference\?tx_ref=/);
    assert.equal(result.found, true);
    assert.equal(result.referenceMatches, true);
    assert.equal(result.status, "successful");
    assert.equal(result.amountMinor, 10);
    assert.equal(result.currency, "USD");
    assert.equal(result.transactionId, "987654321");
    assert.equal(Object.hasOwn(result, "customer"), false);
  } finally {
    global.fetch = originalFetch;
  }
});

test("Flutterwave reference reconciliation safely reports no transaction", async () => {
  const { verifyFlutterwaveTransactionByReference } = require("../lib/payments/provider-adapters");
  const originalFetch = global.fetch;
  global.fetch = async () => ({
    ok: false, status: 404, json: async () => ({ status: "error", message: "Transaction not found" })
  });
  try {
    assert.deepEqual(
      await verifyFlutterwaveTransactionByReference("nxflt-0123456789abcdef0123456789abcdef", baseEnv),
      { found: false, status: "not_found" }
    );
  } finally {
    global.fetch = originalFetch;
  }
});
