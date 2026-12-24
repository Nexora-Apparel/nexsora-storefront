"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createPaymentEventsHandler } = require("../lib/handlers/payment-events-core");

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
