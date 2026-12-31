"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createPaymentEventsHandler } = require("../lib/handlers/payment-events-core");
const { isCjAutoSubmitEnabled } = require("../lib/cj/auto-submit-policy");

function responseRecorder() {
  return {
    statusCode: 200,
    payload: null,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; },
    end() { this.ended = true; return this; }
  };
}

function makeHandler(overrides = {}) {
  const calls = { database: 0, reconcile: 0, notify: 0, submit: 0 };
  const dependencies = {
    database: () => { calls.database += 1; return {}; },
    setSecurityHeaders: () => {},
    rejectMethod: (res) => res.status(405).json({ ok: false, error: "method_not_allowed" }),
    createCheckoutRepository: () => ({}),
    reconcilePayment: async () => { calls.reconcile += 1; return { verified: false }; },
    verifyPaystackWebhookHeaders: () => false,
    getPaystackWebhookDiagnostics: () => ({
      rawBodyPresent: true,
      modernSignatureValid: false,
      legacySignatureValid: false
    }),
    verifyFlutterwaveWebhook: () => true,
    verifyFlutterwaveV4Webhook: () => false,
    isValidFlutterwaveTransactionId: (id) => /^\d+$/.test(id),
    isValidFlutterwaveV4ChargeId: () => false,
    deliverOrderNotification: async () => { calls.notify += 1; },
    submitPaidOrderToCJ: async () => { calls.submit += 1; },
    isCjAutoSubmitEnabled,
    normalizeFlutterwaveV3Webhook: () => ({ reference: "NX-REF-1", transactionId: "123456" }),
    ...overrides
  };
  return { handler: createPaymentEventsHandler(dependencies), calls };
}

test("Paystack webhook rejects invalid signatures before reconciliation", async () => {
  const { handler, calls } = makeHandler();
  const res = responseRecorder();
  await handler({
    method: "POST",
    query: { route: "webhooks/paystack" },
    headers: {},
    rawBody: Buffer.from("{}"),
    body: { event: "charge.success", data: { reference: "NX-REF-1", id: 123 } }
  }, res);
  assert.equal(res.statusCode, 401);
  assert.equal(res.payload.error, "webhook_signature_invalid");
  assert.equal(calls.reconcile, 0);
  assert.equal(calls.database, 0);
});

test("Flutterwave webhook rejects a missing transaction ID", async () => {
  const { handler, calls } = makeHandler({
    normalizeFlutterwaveV3Webhook: () => ({ reference: "NX-REF-1", transactionId: "" })
  });
  const res = responseRecorder();
  await handler({
    method: "POST",
    query: { route: "webhooks/flutterwave" },
    headers: { "verif-hash": "synthetic-test-hash" },
    body: { event: "charge.completed", data: { status: "successful" } }
  }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(res.payload.error, "provider_transaction_id_required");
  assert.equal(calls.reconcile, 0);
  assert.equal(calls.database, 0);
});

test("a provider verification mismatch cannot trigger notification or fulfilment", async () => {
  const { handler, calls } = makeHandler({
    reconcilePayment: async () => {
      calls.reconcile += 1;
      return { verified: false, reason: "amount_or_currency_mismatch" };
    }
  });
  const res = responseRecorder();
  await handler({
    method: "POST",
    query: { route: "webhooks/flutterwave" },
    headers: { "verif-hash": "synthetic-test-hash" },
    body: { event: "charge.completed", data: { status: "successful" } }
  }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.payload.error, "payment_not_verified");
  assert.equal(calls.notify, 0);
  assert.equal(calls.submit, 0);
});

test("a reconciled duplicate is reported as duplicate without a second reconciliation", async () => {
  const { handler, calls } = makeHandler({
    reconcilePayment: async () => {
      calls.reconcile += 1;
      return { verified: true, duplicate: true, orderId: "order-test-1" };
    }
  });
  const res = responseRecorder();
  await handler({
    method: "POST",
    query: { route: "webhooks/flutterwave" },
    headers: { "verif-hash": "synthetic-test-hash" },
    body: { event: "charge.completed", data: { status: "successful" } }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.payment, "verified");
  assert.equal(res.payload.duplicate, true);
  assert.equal(calls.reconcile, 1);
});

test("webhook endpoints reject methods other than POST", async () => {
  const { handler, calls } = makeHandler();
  const res = responseRecorder();
  await handler({
    method: "GET",
    query: { route: "webhooks/flutterwave" },
    headers: {},
    body: {}
  }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.payload.error, "method_not_allowed");
  assert.equal(calls.reconcile, 0);
});

test("CJ submission requires both explicit readiness and auto-submit flags", async () => {
  const previousReady = process.env.NEXSORA_ORDER_CREATION_READY;
  const previousAuto = process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED;
  try {
    process.env.NEXSORA_ORDER_CREATION_READY = "true";
    delete process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED;
    const manual = makeHandler({
      reconcilePayment: async () => ({ verified: true, duplicate: false, orderId: "order-manual" })
    });
    const manualRes = responseRecorder();
    await manual.handler({
      method: "POST",
      query: { route: "webhooks/flutterwave" },
      headers: { "verif-hash": "synthetic-test-hash" },
      body: { event: "charge.completed", data: { status: "successful" } }
    }, manualRes);
    assert.equal(manualRes.statusCode, 200);
    assert.equal(manual.calls.submit, 0);

    process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED = "true";
    const enabled = makeHandler({
      reconcilePayment: async () => ({ verified: true, duplicate: false, orderId: "order-enabled" })
    });
    const enabledRes = responseRecorder();
    await enabled.handler({
      method: "POST",
      query: { route: "webhooks/flutterwave" },
      headers: { "verif-hash": "synthetic-test-hash" },
      body: { event: "charge.completed", data: { status: "successful" } }
    }, enabledRes);
    assert.equal(enabledRes.statusCode, 200);
    assert.equal(enabled.calls.submit, 1);
  } finally {
    if (previousReady === undefined) delete process.env.NEXSORA_ORDER_CREATION_READY;
    else process.env.NEXSORA_ORDER_CREATION_READY = previousReady;
    if (previousAuto === undefined) delete process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED;
    else process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED = previousAuto;
  }
});

test("duplicate successful webhooks never submit a second CJ order", async () => {
  const previousReady = process.env.NEXSORA_ORDER_CREATION_READY;
  const previousAuto = process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED;
  try {
    process.env.NEXSORA_ORDER_CREATION_READY = "true";
    process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED = "true";
    const { handler, calls } = makeHandler({
      reconcilePayment: async () => ({
        verified: true,
        duplicate: true,
        orderId: "order-already-processed"
      })
    });
    const res = responseRecorder();
    await handler({
      method: "POST",
      query: { route: "webhooks/flutterwave" },
      headers: { "verif-hash": "synthetic-test-hash" },
      body: { event: "charge.completed", data: { status: "successful" } }
    }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.duplicate, true);
    assert.equal(calls.submit, 0);
  } finally {
    if (previousReady === undefined) delete process.env.NEXSORA_ORDER_CREATION_READY;
    else process.env.NEXSORA_ORDER_CREATION_READY = previousReady;
    if (previousAuto === undefined) delete process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED;
    else process.env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED = previousAuto;
  }
});

test("isolated Flutterwave live test webhook never reconciles or fulfils a customer order", async () => {
  const calls = { find: 0, verify: 0, mark: 0 };
  const { handler, calls: handlerCalls } = makeHandler({
    normalizeFlutterwaveV3Webhook: () => ({
      reference: "nxflt-0123456789abcdef0123456789abcdef",
      transactionId: "123456789"
    }),
    createFlutterwaveLiveTestRepository: () => ({
      findByReference: async () => {
        calls.find++;
        return {
          reference: "nxflt-0123456789abcdef0123456789abcdef",
          status: "initiated",
          amountMinor: 10,
          currency: "USD",
          expiresAt: new Date(Date.now() + 60_000)
        };
      },
      markSuccessful: async input => {
        calls.mark++;
        assert.equal(input.reference, "nxflt-0123456789abcdef0123456789abcdef");
        assert.equal(input.transactionId, "123456789");
        return { verified: true, duplicate: false };
      },
      expire: async () => false
    }),
    verifyPayment: async input => {
      calls.verify++;
      assert.equal(input.provider, "flutterwave");
      assert.equal(input.expectedAmountMinor, 10);
      assert.equal(input.expectedCurrency, "USD");
      return { verified: true, providerTransactionId: "123456789" };
    }
  });
  const res = responseRecorder();
  await handler({
    method: "POST",
    query: { route: "webhooks/flutterwave" },
    headers: { "verif-hash": "synthetic-test-hash" },
    body: { event: "charge.completed", data: { status: "successful" } }
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.payment, "test_verified");
  assert.equal(calls.find, 1);
  assert.equal(calls.verify, 1);
  assert.equal(calls.mark, 1);
  assert.equal(handlerCalls.reconcile, 0);
  assert.equal(handlerCalls.notify, 0);
  assert.equal(handlerCalls.submit, 0);
});

test("provider-confirmed failed checkout is acknowledged without notification or fulfilment", async () => {
  const { handler, calls } = makeHandler({
    createCheckoutRepository: () => ({
      findByProviderReference: async () => ({
        provider: "flutterwave", orderNumber: "NX-TEST-EXPIRED",
        paymentStatus: "initiated", orderStatus: "pending"
      })
    }),
    reconcilePayment: async () => {
      calls.reconcile += 1;
      return { verified: false, failed: true, duplicate: false, orderId: "order-expired" };
    }
  });
  const redirect = responseRecorder();
  await handler({
    method: "GET",
    query: { route: "payment-return", tx_ref: "nxf-test-12345678", transaction_id: "123456" },
    headers: {},
    body: {}
  }, redirect);
  assert.equal(redirect.statusCode, 303);
  assert.equal(redirect.headers.Location, "/?payment=verify&tx_ref=nxf-test-12345678&transaction_id=123456");
  assert.equal(redirect.payload, null);
  assert.equal(calls.reconcile, 0);

  const res = responseRecorder();
  await handler({
    method: "GET",
    query: { route: "payment-return", format: "json", tx_ref: "nxf-test-12345678", transaction_id: "123456" },
    headers: {},
    body: {}
  }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.payment, "failed");
  assert.equal(calls.notify, 0);
  assert.equal(calls.submit, 0);
});
