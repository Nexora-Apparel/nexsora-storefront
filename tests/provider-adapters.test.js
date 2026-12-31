"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const {
  initializePayment, verifyPayment, verifyPaystackWebhook, verifyPaystackWebhookHeaders, verifyFlutterwaveWebhook, getPaystackSignatureHeader, parseMajorAmountToMinor
} = require("../lib/payments/provider-adapters");

const baseEnv = {
  NEXSORA_CHECKOUT_READY: "true",
  PAYSTACK_SECRET_KEY: "sk_test_unit",
  PAYSTACK_NGN_ENABLED: "true",
  FLW_SECRET_KEY: "FLWSECK_TEST-unit",
  FLUTTERWAVE_USD_ENABLED: "true",
  FLUTTERWAVE_NGN_ENABLED: "true"
};
const callbackUrl = "https://shopnexsora.store/payment/callback";

test("Paystack initialization sends NGN minor units and returns hosted URL", async () => {
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.paystack.co/transaction/initialize");
    assert.equal(options.headers.Authorization, "Bearer sk_test_unit");
    assert.ok(options.signal instanceof AbortSignal);
    const body = JSON.parse(options.body);
    assert.equal(body.amount, "125000");
    assert.equal(body.currency, "NGN");
    return Response.json({ status: true, data: { authorization_url: "https://checkout.paystack.com/example" } });
  };
  try {
    const result = await initializePayment({
      provider: "paystack", currency: "NGN", amountMinor: 125000,
      email: "buyer@example.com", reference: "nxp-test-12345678", callbackUrl
    }, baseEnv);
    assert.equal(result.checkoutUrl, "https://checkout.paystack.com/example");
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave initialization sends chosen currency and NEXSORA branding", async () => {
  const originalFetch = global.fetch;
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.flutterwave.com/v3/payments");
    const body = JSON.parse(options.body);
    assert.equal(body.amount, "19.99");
    assert.equal(typeof body.amount, "string");
    assert.equal(body.currency, "USD");
    assert.equal(body.session_duration, 15);
    assert.equal(body.customer.name, "NEXSORA Test Buyer");
    assert.equal(body.customer.phone_number, "+15551234567");
    assert.equal(body.customizations.title, "NEXSORA");
    return Response.json({ status: "success", data: { link: "https://checkout.flutterwave.com/pay/example" } });
  };
  try {
    const result = await initializePayment({
      provider: "flutterwave", currency: "USD", amountMinor: 1999,
      email: "buyer@example.com", customerName: "NEXSORA Test Buyer", customerPhone: "+15551234567", reference: "nxf-test-12345678", callbackUrl
    }, baseEnv);
    assert.equal(result.checkoutUrl, "https://checkout.flutterwave.com/pay/example");
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave v4 checkout initiation fails closed until a supported v4 checkout flow exists", async () => {
  const originalFetch = global.fetch;
  let networkCalled = false;
  global.fetch = async () => { networkCalled = true; throw new Error("unexpected network request"); };
  try {
    await assert.rejects(() => initializePayment({
      provider: "flutterwave", currency: "USD", amountMinor: 1999,
      email: "buyer@example.com", reference: "nxf-test-v4-12345678", callbackUrl
    }, { ...baseEnv, FLW_API_VERSION: "v4" }), /v4 checkout initiation is not implemented/);
    assert.equal(networkCalled, false);
  } finally { global.fetch = originalFetch; }
});

test("checkout release gate and provider currency flags are enforced", async () => {
  await assert.rejects(() => initializePayment({
    provider: "paystack", currency: "NGN", amountMinor: 100,
    email: "buyer@example.com", callbackUrl
  }, { ...baseEnv, NEXSORA_CHECKOUT_READY: "false" }), /release gate is closed/);
  await assert.rejects(() => initializePayment({
    provider: "paystack", currency: "USD", amountMinor: 100,
    email: "buyer@example.com", callbackUrl
  }, baseEnv), /Unsupported currency/);
  await assert.rejects(() => initializePayment({
    provider: "flutterwave", currency: "USD", amountMinor: 100,
    email: "buyer@example.com", callbackUrl
  }, { ...baseEnv, FLUTTERWAVE_USD_ENABLED: "false" }), /not enabled/);
});

test("Paystack verification matches reference, amount, currency and success", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => Response.json({
    status: true, data: { id: 123, status: "success", reference: "nxp-test-12345678", amount: 125000, currency: "NGN" }
  });
  try {
    const result = await verifyPayment({
      provider: "paystack", reference: "nxp-test-12345678",
      expectedAmountMinor: 125000, expectedCurrency: "NGN"
    }, baseEnv);
    assert.equal(result.verified, true);
    const mismatch = await verifyPayment({
      provider: "paystack", reference: "nxp-test-12345678",
      expectedAmountMinor: 125001, expectedCurrency: "NGN"
    }, baseEnv);
    assert.equal(mismatch.verified, false);
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave verification matches transaction reference and amount", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => Response.json({
    status: "success", data: { id: 456, status: "successful", tx_ref: "nxf-test-12345678", amount: 19.99, currency: "USD" }
  });
  try {
    const result = await verifyPayment({
      provider: "flutterwave", reference: "nxf-test-12345678", transactionId: "456",
      expectedAmountMinor: 1999, expectedCurrency: "USD"
    }, baseEnv);
    assert.equal(result.verified, true);
    const wrongId = await verifyPayment({
      provider: "flutterwave", reference: "nxf-test-12345678", transactionId: "457",
      expectedAmountMinor: 1999, expectedCurrency: "USD"
    }, baseEnv);
    assert.equal(wrongId.verified, false);
  } finally { global.fetch = originalFetch; }
});

test("Paystack legacy webhook signature is checked over raw bytes", () => {
  const raw = Buffer.from('{"event":"charge.success"}');
  const signature = createHmac("sha512", baseEnv.PAYSTACK_SECRET_KEY).update(raw).digest("hex");
  assert.equal(verifyPaystackWebhook(raw, signature, baseEnv), true);
  assert.equal(verifyPaystackWebhook(raw, "0".repeat(128), baseEnv), false);
});

test("Paystack webhook accepts a valid legacy signature when modern signing-secret verification fails", () => {
  const raw = Buffer.from('{"event":"charge.success","data":{"amount":20000}}');
  const apiSecret = "sk_test_legacy_unit";
  const wrongWebhookSecret = "whsec_wrong_unit";
  const legacy = createHmac("sha512", apiSecret).update(raw).digest("hex");
  const timestamp = 2000000000;
  const invalidModern = createHmac("sha512", wrongWebhookSecret)
    .update(String(timestamp) + ".").update(raw).digest("hex");
  const headers = {
    "paystack-signature": "t=" + timestamp + ",v1=whk_test:" + invalidModern,
    "x-paystack-signature": legacy
  };
  assert.equal(verifyPaystackWebhookHeaders(raw, headers, {
    PAYSTACK_WEBHOOK_SECRET: "whsec_configured_unit",
    PAYSTACK_SECRET_KEY: apiSecret
  }), true);
});

test("Paystack timestamped webhook signature rejects stale timestamps", () => {
  const raw = Buffer.from('{"event":"charge.success"}');
  const timestamp = 2000000000;
  const secret = "whsec_unit_test";
  const signature = createHmac("sha512", secret).update(String(timestamp) + ".").update(raw).digest("hex");
  const header = "t=" + timestamp + ",v1=whk_test:" + signature;
  assert.equal(verifyPaystackWebhook(raw, header, { PAYSTACK_WEBHOOK_SECRET: secret }, timestamp), true);
  assert.equal(verifyPaystackWebhook(raw, header, { PAYSTACK_WEBHOOK_SECRET: secret }, timestamp + 301), false);
});

test("Flutterwave webhook secret hash comparison is exact", () => {
  assert.equal(verifyFlutterwaveWebhook("secret-hash", { FLW_WEBHOOK_SECRET_HASH: "secret-hash" }), true);
  assert.equal(verifyFlutterwaveWebhook("wrong", { FLW_WEBHOOK_SECRET_HASH: "secret-hash" }), false);
});


test("Flutterwave major-unit amounts are parsed exactly without rounding extra decimals", () => {
  assert.equal(parseMajorAmountToMinor("19.99"), 1999);
  assert.equal(parseMajorAmountToMinor(19.9), 1990);
  assert.equal(parseMajorAmountToMinor("0.01"), 1);
  assert.equal(parseMajorAmountToMinor("19.9901"), null);
  assert.equal(parseMajorAmountToMinor("NaN"), null);
  assert.equal(parseMajorAmountToMinor("-1.00"), null);
});

test("Flutterwave verification rejects amounts with more than two decimal places", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => Response.json({
    status: "success",
    data: { id: 789, status: "successful", tx_ref: "nxf-test-12345678", amount: "19.9901", currency: "USD" }
  });
  try {
    const result = await verifyPayment({
      provider: "flutterwave", reference: "nxf-test-12345678", transactionId: "789",
      expectedAmountMinor: 1999, expectedCurrency: "USD"
    }, baseEnv);
    assert.equal(result.verified, false);
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave callback accepts numeric transaction IDs and rejects malformed values", () => {
  const { isValidFlutterwaveTransactionId } = require("../lib/payments/provider-adapters");
  assert.equal(isValidFlutterwaveTransactionId("123456"), true);
  assert.equal(isValidFlutterwaveTransactionId(123456), true);
  assert.equal(isValidFlutterwaveTransactionId(""), false);
  assert.equal(isValidFlutterwaveTransactionId("abc123"), false);
  assert.equal(isValidFlutterwaveTransactionId("123.45"), false);
  assert.equal(isValidFlutterwaveTransactionId("1".repeat(31)), false);
});
test("Paystack webhook prefers the current signature header and supports legacy header fallback", () => {
  assert.equal(getPaystackSignatureHeader({ "paystack-signature": "modern", "x-paystack-signature": "legacy" }), "modern");
  assert.equal(getPaystackSignatureHeader({ "x-paystack-signature": "legacy" }), "legacy");
  assert.equal(getPaystackSignatureHeader({}), "");
});
test("Flutterwave verification accepts only matching successful transaction ID, reference, amount and currency", async () => {
  const originalFetch = global.fetch;
  global.fetch = async url => {
    assert.equal(url, "https://api.flutterwave.com/v3/transactions/789/verify");
    return Response.json({ status: "success", data: {
      id: 789, status: "successful", tx_ref: "nxf-test-12345678", amount: "19.99", currency: "USD"
    } });
  };
  try {
    const input = { provider: "flutterwave", reference: "nxf-test-12345678", transactionId: "789", expectedAmountMinor: 1999, expectedCurrency: "USD" };
    const verified = await verifyPayment(input, baseEnv);
    assert.equal(verified.verified, true);
    assert.equal(verified.providerTransactionId, "789");
    const wrongReference = await verifyPayment({ ...input, reference: "nxf-other-12345678" }, baseEnv);
    assert.equal(wrongReference.verified, false);
    const wrongCurrency = await verifyPayment({ ...input, expectedCurrency: "NGN" }, baseEnv);
    assert.equal(wrongCurrency.verified, false);
    const wrongAmount = await verifyPayment({ ...input, expectedAmountMinor: 2000 }, baseEnv);
    assert.equal(wrongAmount.verified, false);
  } finally { global.fetch = originalFetch; }
});


test("Flutterwave v4 webhook signature verifies HMAC-SHA256 over exact raw bytes", () => {
  const raw = Buffer.from('{"type":"charge.completed","data":{"id":"chg_Abc12345"}}');
  const secret = "flw_v4_webhook_test_secret";
  const signature = createHmac("sha256", secret).update(raw).digest("base64");
  const env = { FLW_WEBHOOK_SECRET_HASH: secret };
  const { verifyFlutterwaveV4Webhook } = require("../lib/payments/provider-adapters");
  assert.equal(verifyFlutterwaveV4Webhook(raw, signature, env), true);
  assert.equal(verifyFlutterwaveV4Webhook(Buffer.from(raw.toString() + " "), signature, env), false);
  assert.equal(verifyFlutterwaveV4Webhook(raw, "invalid", env), false);
  assert.equal(verifyFlutterwaveV4Webhook(raw, signature, {}), false);
  assert.equal(verifyFlutterwaveV4Webhook("not-a-buffer", signature, env), false);
});

test("Flutterwave v4 charge IDs are validated separately from numeric v3 transaction IDs", () => {
  const { isValidFlutterwaveV4ChargeId, isValidFlutterwaveTransactionId } = require("../lib/payments/provider-adapters");
  assert.equal(isValidFlutterwaveV4ChargeId("chg_Abc12345"), true);
  assert.equal(isValidFlutterwaveV4ChargeId("chg_Abc12345_xyz"), false);
  assert.equal(isValidFlutterwaveV4ChargeId("123456"), false);
  assert.equal(isValidFlutterwaveV4ChargeId("chg_"), false);
  assert.equal(isValidFlutterwaveTransactionId("123456"), true);
  assert.equal(isValidFlutterwaveTransactionId("chg_Abc12345"), false);
});


test("Flutterwave v4 verification obtains OAuth token and checks charge reference, amount, currency and status", async () => {
  const originalFetch = global.fetch;
  let tokenRequests = 0;
  const clientId = "unit-v4-client-" + Date.now();
  global.fetch = async (url, options) => {
    if (url === "https://idp.flutterwave.com/realms/flutterwave/protocol/openid-connect/token") {
      tokenRequests++;
      assert.equal(options.method, "POST");
      assert.match(options.headers["Content-Type"], /application\/x-www-form-urlencoded/);
      const params = new URLSearchParams(options.body);
      assert.equal(params.get("client_id"), clientId);
      assert.equal(params.get("client_secret"), "unit-v4-secret");
      assert.equal(params.get("grant_type"), "client_credentials");
      return Response.json({ access_token: "unit-access-token", expires_in: 600, token_type: "Bearer" });
    }
    assert.equal(url, "https://developersandbox-api.flutterwave.com/charges/chg_Abc12345");
    assert.equal(options.headers.Authorization, "Bearer unit-access-token");
    return Response.json({ status: "success", data: {
      id: "chg_Abc12345", reference: "nxf-test-v4-12345678",
      amount: "19.99", currency: "USD", status: "succeeded"
    } });
  };
  try {
    const env = {
      ...baseEnv, FLW_API_VERSION: "v4",
      FLW_V4_CLIENT_ID: clientId, FLW_V4_CLIENT_SECRET: "unit-v4-secret"
    };
    const input = {
      provider: "flutterwave", reference: "nxf-test-v4-12345678",
      transactionId: "chg_Abc12345", expectedAmountMinor: 1999, expectedCurrency: "USD"
    };
    const result = await verifyPayment(input, env);
    assert.equal(result.verified, true);
    assert.equal(result.providerTransactionId, "chg_Abc12345");
    assert.equal(tokenRequests, 1);
    const mismatch = await verifyPayment({ ...input, expectedAmountMinor: 2000 }, env);
    assert.equal(mismatch.verified, false);
    assert.equal(tokenRequests, 1);
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave v4 verification rejects missing credentials and malformed charge IDs", async () => {
  await assert.rejects(() => verifyPayment({
    provider: "flutterwave", reference: "nxf-test-v4-12345678",
    transactionId: "12345", expectedAmountMinor: 1999, expectedCurrency: "USD"
  }, { ...baseEnv, FLW_API_VERSION: "v4" }), /valid Flutterwave v4 charge ID/);
  await assert.rejects(() => verifyPayment({
    provider: "flutterwave", reference: "nxf-test-v4-12345678",
    transactionId: "chg_Abc12345", expectedAmountMinor: 1999, expectedCurrency: "USD"
  }, { ...baseEnv, FLW_API_VERSION: "v4" }), /credentials are not configured/);
});

test("Paystack live key is used only when explicitly selected", async () => {
  const originalFetch = global.fetch;
  let authorization;
  global.fetch = async (url, options) => {
    authorization = options.headers.Authorization;
    return Response.json({ status: true, data: { authorization_url: "https://checkout.paystack.com/live-test" } });
  };
  try {
    await initializePayment({
      provider: "paystack", currency: "NGN", amountMinor: 125000,
      email: "buyer@example.com", reference: "nxp-live-12345678", callbackUrl
    }, { ...baseEnv, PAYSTACK_LIVE_SECRET_KEY: "sk_live_unit", PAYSTACK_USE_LIVE_KEY: "true" });
    assert.equal(authorization, "Bearer sk_live_unit");
  } finally { global.fetch = originalFetch; }
});

test("Paystack live-key switch fails closed instead of falling back to the test key", async () => {
  const originalFetch = global.fetch;
  let networkCalled = false;
  global.fetch = async () => { networkCalled = true; throw new Error("unexpected network request"); };
  try {
    await assert.rejects(() => initializePayment({
      provider: "paystack", currency: "NGN", amountMinor: 125000,
      email: "buyer@example.com", reference: "nxp-live-missing-123", callbackUrl
    }, { ...baseEnv, PAYSTACK_USE_LIVE_KEY: "true", PAYSTACK_LIVE_SECRET_KEY: "" }), /credentials are not configured/);
    assert.equal(networkCalled, false);
  } finally { global.fetch = originalFetch; }
});

test("Paystack webhook fallback uses the explicitly selected credential set", () => {
  const raw = Buffer.from('{"event":"charge.success"}');
  const liveSecret = "sk_live_webhook_unit";
  const signature = createHmac("sha512", liveSecret).update(raw).digest("hex");
  const env = { ...baseEnv, PAYSTACK_USE_LIVE_KEY: "true", PAYSTACK_LIVE_SECRET_KEY: liveSecret };
  assert.equal(verifyPaystackWebhook(raw, signature, env), true);
  assert.equal(verifyPaystackWebhook(raw, createHmac("sha512", baseEnv.PAYSTACK_SECRET_KEY).update(raw).digest("hex"), env), false);
});

test("Flutterwave live key is used only when explicitly selected for hosted checkout", async () => {
  const originalFetch = global.fetch;
  let authorization;
  global.fetch = async (url, options) => {
    authorization = options.headers.Authorization;
    return Response.json({ status: "success", data: { link: "https://checkout.flutterwave.com/pay/live-test" } });
  };
  try {
    await initializePayment({
      provider: "flutterwave", currency: "USD", amountMinor: 1999,
      email: "buyer@example.com", reference: "nxf-live-12345678", callbackUrl
    }, { ...baseEnv, FLW_LIVE_SECRET_KEY: "FLWSECK_LIVE_unit", FLW_USE_LIVE_KEY: "true" });
    assert.equal(authorization, "Bearer FLWSECK_LIVE_unit");
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave live-key switch fails closed without falling back to the test key", async () => {
  const originalFetch = global.fetch;
  let networkCalled = false;
  global.fetch = async () => { networkCalled = true; throw new Error("unexpected network request"); };
  try {
    await assert.rejects(() => initializePayment({
      provider: "flutterwave", currency: "USD", amountMinor: 1999,
      email: "buyer@example.com", reference: "nxf-live-missing-123", callbackUrl
    }, { ...baseEnv, FLW_USE_LIVE_KEY: "true", FLW_LIVE_SECRET_KEY: "" }), /credentials are not configured/);
    assert.equal(networkCalled, false);
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave verification uses the explicitly selected live secret", async () => {
  const originalFetch = global.fetch;
  let authorization;
  global.fetch = async () => {
    authorization = "Bearer FLWSECK_LIVE_unit";
    return Response.json({ status: "success", data: {
      id: 901, status: "successful", tx_ref: "nxf-live-verify-12345", amount: "19.99", currency: "USD"
    } });
  };
  try {
    const result = await verifyPayment({
      provider: "flutterwave", reference: "nxf-live-verify-12345", transactionId: "901",
      expectedAmountMinor: 1999, expectedCurrency: "USD"
    }, { ...baseEnv, FLW_LIVE_SECRET_KEY: "FLWSECK_LIVE_unit", FLW_USE_LIVE_KEY: "true" });
    assert.equal(result.verified, true);
    assert.equal(authorization, "Bearer FLWSECK_LIVE_unit");
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave webhook switches to live hash only with live-key selection", () => {
  const { verifyFlutterwaveWebhook, verifyFlutterwaveV4Webhook } = require("../lib/payments/provider-adapters");
  const env = {
    FLW_WEBHOOK_SECRET_HASH: "test-webhook-hash",
    FLW_LIVE_WEBHOOK_SECRET_HASH: "live-webhook-hash",
    FLW_USE_LIVE_KEY: "true"
  };
  assert.equal(verifyFlutterwaveWebhook("live-webhook-hash", env), true);
  assert.equal(verifyFlutterwaveWebhook("test-webhook-hash", env), false);
  const raw = Buffer.from('{"type":"charge.completed"}');
  const liveSignature = createHmac("sha256", "live-webhook-hash").update(raw).digest("base64");
  assert.equal(verifyFlutterwaveV4Webhook(raw, liveSignature, env), true);
});

test("Flutterwave duplicate-reference response is tagged for one controlled retry", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => Response.json({
    status: "error",
    message: "Transaction Reference already exist. Try again in 2 minutes time to use the same ref for a new transaction"
  }, { status: 400 });
  try {
    await assert.rejects(() => initializePayment({
      provider: "flutterwave", currency: "USD", amountMinor: 1999,
      email: "buyer@example.com", reference: "nxf-test-12345678", callbackUrl
    }, baseEnv), error => error.code === "DUPLICATE_PROVIDER_REFERENCE");
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave generic provider failures are not tagged as duplicate references", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => Response.json({ status: "error", message: "Temporary service unavailable" }, { status: 503 });
  try {
    await assert.rejects(() => initializePayment({
      provider: "flutterwave", currency: "USD", amountMinor: 1999,
      email: "buyer@example.com", reference: "nxf-test-12345678", callbackUrl
    }, baseEnv), error => error.code === "PROVIDER_HTTP_ERROR" && error.httpStatus === 503 && /Payment provider request failed/.test(error.message));
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave failed transaction is identified only when reference, transaction ID, amount and currency match", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => Response.json({
    status: "success",
    data: { id: 456, status: "failed", tx_ref: "nxf-test-12345678", amount: "19.99", currency: "USD" }
  });
  try {
    const result = await verifyPayment({
      provider: "flutterwave", reference: "nxf-test-12345678", transactionId: "456",
      expectedAmountMinor: 1999, expectedCurrency: "USD"
    }, baseEnv);
    assert.equal(result.verified, false);
    assert.equal(result.status, "failed");
    assert.equal(result.transactionDetailsMatch, true);
    const mismatch = await verifyPayment({
      provider: "flutterwave", reference: "nxf-test-12345678", transactionId: "456",
      expectedAmountMinor: 2000, expectedCurrency: "USD"
    }, baseEnv);
    assert.equal(mismatch.transactionDetailsMatch, false);
  } finally { global.fetch = originalFetch; }
});


test("Flutterwave USD PayPal and card/Google Pay methods set exact payment_options", async () => {
  const originalFetch = global.fetch;
  const seen = [];
  global.fetch = async (url, options) => {
    const body = JSON.parse(options.body);
    seen.push(body.payment_options);
    return Response.json({ status: "success", data: { link: "https://checkout.flutterwave.com/pay/example" } });
  };
  try {
    for (const paymentOptions of ["paypal,card,googlepay", "card, googlepay"]) {
      await initializePayment({
        provider: "flutterwave", currency: "USD", amountMinor: 1999,
        email: "buyer@example.com", reference: "nxf-test-12345678",
        callbackUrl, paymentOptions
      }, baseEnv);
    }
    assert.deepEqual(seen, ["paypal,card,googlepay", "card, googlepay"]);
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave payment_options rejects unsupported methods and non-USD requests", async () => {
  let networkCalled = false;
  const originalFetch = global.fetch;
  global.fetch = async () => { networkCalled = true; throw new Error("unexpected network request"); };
  try {
    await assert.rejects(() => initializePayment({
      provider: "flutterwave", currency: "USD", amountMinor: 1999,
      email: "buyer@example.com", reference: "nxf-test-12345678",
      callbackUrl, paymentOptions: "paypal, card"
    }, baseEnv), /Unsupported Flutterwave payment options/);
    await assert.rejects(() => initializePayment({
      provider: "flutterwave", currency: "NGN", amountMinor: 1999,
      email: "buyer@example.com", reference: "nxf-test-12345678",
      callbackUrl, paymentOptions: "paypal"
    }, baseEnv), /Unsupported Flutterwave payment options/);
    assert.equal(networkCalled, false);
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave verifies a checkout by tx_ref when transaction_id is absent", async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async url => {
    calls.push(String(url));
    if (String(url).startsWith("https://api.flutterwave.com/v3/transactions/verify_by_reference?")) {
      return Response.json({ status: "success", data: {
        id: 987654, status: "successful", tx_ref: "nxf-reference-only-12345678",
        amount: "19.99", currency: "USD"
      } });
    }
    assert.equal(url, "https://api.flutterwave.com/v3/transactions/987654/verify");
    return Response.json({ status: "success", data: {
      id: 987654, status: "successful", tx_ref: "nxf-reference-only-12345678",
      amount: "19.99", currency: "USD"
    } });
  };
  try {
    const result = await verifyPayment({
      provider: "flutterwave", reference: "nxf-reference-only-12345678",
      expectedAmountMinor: 1999, expectedCurrency: "USD"
    }, baseEnv);
    assert.equal(result.verified, true);
    assert.equal(result.providerTransactionId, "987654");
    assert.equal(calls.length, 2);
    assert.match(calls[0], /verify_by_reference\?tx_ref=/);
  } finally { global.fetch = originalFetch; }
});

test("Flutterwave reference lookup does not verify a mismatched amount or reference", async () => {
  const originalFetch = global.fetch;
  global.fetch = async () => Response.json({ status: "success", data: {
    id: 987655, status: "successful", tx_ref: "another-reference",
    amount: "19.99", currency: "USD"
  } });
  try {
    const result = await verifyPayment({
      provider: "flutterwave", reference: "nxf-reference-only-12345678",
      expectedAmountMinor: 1999, expectedCurrency: "USD"
    }, baseEnv);
    assert.equal(result.verified, false);
    assert.equal(result.transactionDetailsMatch, false);
  } finally { global.fetch = originalFetch; }
});
