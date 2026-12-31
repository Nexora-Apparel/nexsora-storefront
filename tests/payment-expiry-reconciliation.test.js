"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createPaymentExpiryReconciliationHandler } = require("../lib/handlers/payment-expiry-reconciliation-core");

function responseRecorder() {
  return {
    statusCode: 200, payload: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
}

function makeHandler(overrides = {}) {
  const calls = { lookup: [], failed: [], reconcile: [], scanned: null };
  const attempt = {
    providerReference: "nxf-0123456789abcdef0123456789abcdef",
    amountMinor: 2809, currency: "USD", orderId: "order-1"
  };
  const handler = createPaymentExpiryReconciliationHandler({
    database: () => ({}),
    setSecurityHeaders: () => {},
    rejectMethod: res => res.status(405).json({ ok: false, error: "method_not_allowed" }),
    createCheckoutRepository: () => ({
      findExpiredFlutterwaveAttempts: async input => {
        calls.scanned = input;
        return [attempt];
      },
      markPaymentFailed: async input => { calls.failed.push(input); return { orderId: "order-1" }; }
    }),
    verifyFlutterwaveTransactionByReference: async reference => {
      calls.lookup.push(reference);
      return { found: true, referenceMatches: true, amountMinor: 2809, currency: "USD", transactionId: "123456", status: "failed" };
    },
    reconcilePayment: async input => {
      calls.reconcile.push(input);
      return { verified: true, duplicate: false };
    },
    ...overrides
  });
  return { handler, calls };
}

test("expiry worker requires configured cron secret and valid bearer authorization", async () => {
  const previous = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    const first = makeHandler();
    const firstRes = responseRecorder();
    await first.handler({ method: "GET", headers: {} }, firstRes);
    assert.equal(firstRes.statusCode, 503);

    process.env.CRON_SECRET = "unit-cron-secret";
    const second = makeHandler();
    const secondRes = responseRecorder();
    await second.handler({ method: "GET", headers: { authorization: "Bearer wrong" } }, secondRes);
    assert.equal(secondRes.statusCode, 401);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test("expiry worker queries only 15-minute-old attempts and records provider-confirmed failures", async () => {
  const previous = process.env.CRON_SECRET;
  try {
    process.env.CRON_SECRET = "unit-cron-secret";
    const { handler, calls } = makeHandler();
    const res = responseRecorder();
    await handler({ method: "GET", headers: { authorization: "Bearer unit-cron-secret" } }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(calls.scanned, { ageMinutes: 15, limit: 25 });
    assert.equal(calls.failed.length, 1);
    assert.equal(calls.failed[0].provider, "flutterwave");
    assert.equal(res.payload.markedFailed, 1);
    assert.equal(calls.reconcile.length, 0);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test("expiry worker re-verifies successful transactions before marking paid", async () => {
  const previous = process.env.CRON_SECRET;
  try {
    process.env.CRON_SECRET = "unit-cron-secret";
    const { handler, calls } = makeHandler({
      verifyFlutterwaveTransactionByReference: async () => ({
        found: true, referenceMatches: true, amountMinor: 2809,
        currency: "USD", transactionId: "123456", status: "successful"
      })
    });
    const res = responseRecorder();
    await handler({ method: "GET", headers: { authorization: "Bearer unit-cron-secret" } }, res);
    assert.equal(res.payload.markedPaid, 1);
    assert.equal(calls.reconcile.length, 1);
    assert.equal(calls.failed.length, 0);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test("expiry worker leaves unknown, pending, missing, and mismatched provider results untouched", async () => {
  const previous = process.env.CRON_SECRET;
  try {
    process.env.CRON_SECRET = "unit-cron-secret";
    for (const lookup of [
      { found: false, status: "not_found" },
      { found: true, referenceMatches: true, amountMinor: 2809, currency: "USD", transactionId: "123456", status: "pending" },
      { found: true, referenceMatches: false, amountMinor: 2809, currency: "USD", transactionId: "123456", status: "failed" },
      { found: true, referenceMatches: true, amountMinor: 2808, currency: "USD", transactionId: "123456", status: "failed" }
    ]) {
      const { handler, calls } = makeHandler({
        verifyFlutterwaveTransactionByReference: async () => lookup
      });
      const res = responseRecorder();
      await handler({ method: "GET", headers: { authorization: "Bearer unit-cron-secret" } }, res);
      assert.equal(res.statusCode, 200);
      assert.equal(res.payload.markedFailed, 0);
      assert.equal(res.payload.markedPaid, 0);
      assert.equal(calls.failed.length, 0);
      assert.equal(calls.reconcile.length, 0);
    }
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});
