"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { reconcilePayment } = require("../lib/payments/payment-reconciliation");

const attempt = {
  paymentAttemptId: "attempt-1",
  orderId: "order-1",
  provider: "flutterwave",
  amountMinor: 2500,
  currency: "USD",
  paymentStatus: "initiated"
};

test("reconciliation verifies exact persisted amount and currency before marking paid", async () => {
  let saved = 0;
  const result = await reconcilePayment({
    repository: {
      findByProviderReference: async () => attempt,
      markPaymentSuccessful: async input => {
        saved++;
        assert.equal(input.reference, "nxf-12345678");
        assert.equal(input.provider, "flutterwave");
        assert.equal(input.transactionId, "987654");
        return { orderId: "order-1" };
      }
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async input => {
      assert.equal(input.expectedAmountMinor, 2500);
      assert.equal(input.expectedCurrency, "USD");
      return { verified: true, providerTransactionId: "987654" };
    }
  });
  assert.equal(result.verified, true);
  assert.equal(result.duplicate, false);
  assert.equal(saved, 1);
});

test("reconciliation never writes when provider verification fails", async () => {
  let saved = 0;
  const result = await reconcilePayment({
    repository: {
      findByProviderReference: async () => attempt,
      markPaymentSuccessful: async () => { saved++; }
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async () => ({ verified: false })
  });
  assert.equal(result.verified, false);
  assert.equal(saved, 0);
});

test("duplicate successful webhook is idempotent and does not re-query provider", async () => {
  let verified = 0;
  const result = await reconcilePayment({
    repository: {
      findByProviderReference: async () => ({ ...attempt, paymentStatus: "successful", providerTransactionId: "987654" }),
      markPaymentSuccessful: async () => { throw new Error("must_not_write"); }
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async () => { verified++; return { verified: true }; }
  });
  assert.equal(result.duplicate, true);
  assert.equal(verified, 0);
});

test("reconciliation rejects provider mismatch before verification", async () => {
  await assert.rejects(reconcilePayment({
    repository: {
      findByProviderReference: async () => ({ ...attempt, provider: "paystack" }),
      markPaymentSuccessful: async () => null
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async () => ({ verified: true })
  }), /payment_provider_mismatch/);
});

test("concurrent duplicate webhook is treated as duplicate after another request commits", async () => {
  let reads = 0;
  const result = await reconcilePayment({
    repository: {
      findByProviderReference: async () => {
        reads++;
        return reads === 1
          ? attempt
          : { ...attempt, paymentStatus: "successful", providerTransactionId: "987654" };
      },
      markPaymentSuccessful: async () => null
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async () => ({ verified: true, providerTransactionId: "987654" })
  });
  assert.equal(result.verified, true);
  assert.equal(result.duplicate, true);
  assert.equal(result.orderId, "order-1");
  assert.equal(reads, 2);
});

test("concurrent transition with a different transaction ID remains a conflict", async () => {
  let reads = 0;
  await assert.rejects(reconcilePayment({
    repository: {
      findByProviderReference: async () => {
        reads++;
        return reads === 1
          ? attempt
          : { ...attempt, paymentStatus: "successful", providerTransactionId: "different-tx" };
      },
      markPaymentSuccessful: async () => null
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async () => ({ verified: true, providerTransactionId: "987654" })
  }), /payment_state_transition_conflict/);
});

test("already-successful attempt rejects a different transaction ID", async () => {
  let verified = 0;
  await assert.rejects(reconcilePayment({
    repository: {
      findByProviderReference: async () => ({ ...attempt, paymentStatus: "successful", providerTransactionId: "987654" }),
      markPaymentSuccessful: async () => { throw new Error("must_not_write"); }
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "different-tx",
    verify: async () => { verified++; return { verified: true }; }
  }), /payment_state_transition_conflict/);
  assert.equal(verified, 0);
});


test("Flutterwave attempt becomes failed only after provider confirms failed status and exact transaction details", async () => {
  let failedWrites = 0;
  const result = await reconcilePayment({
    repository: {
      findByProviderReference: async () => attempt,
      markPaymentSuccessful: async () => { throw new Error("must_not_mark_paid"); },
      markPaymentFailed: async input => {
        failedWrites++;
        assert.deepEqual(input, { reference: "nxf-12345678", provider: "flutterwave", transactionId: "987654" });
        return { orderId: "order-1", paymentAttemptId: "attempt-1" };
      }
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async () => ({ verified: false, status: "failed", transactionDetailsMatch: true })
  });
  assert.equal(result.failed, true);
  assert.equal(result.verified, false);
  assert.equal(failedWrites, 1);
});

test("unverified, pending, or mismatched Flutterwave transactions never expire an attempt", async () => {
  for (const providerResult of [
    { verified: false, status: "pending", transactionDetailsMatch: true },
    { verified: false, status: "failed", transactionDetailsMatch: false },
    { verified: false, status: "unknown", transactionDetailsMatch: true }
  ]) {
    let failedWrites = 0;
    const result = await reconcilePayment({
      repository: {
        findByProviderReference: async () => attempt,
        markPaymentSuccessful: async () => null,
        markPaymentFailed: async () => { failedWrites++; return null; }
      },
      provider: "flutterwave",
      reference: "nxf-12345678",
      transactionId: "987654",
      verify: async () => providerResult
    });
    assert.equal(result.failed, undefined);
    assert.equal(result.verified, false);
    assert.equal(failedWrites, 0);
  }
});

test("duplicate callback for the same provider-confirmed failed transaction is idempotent", async () => {
  let verified = 0;
  const result = await reconcilePayment({
    repository: {
      findByProviderReference: async () => ({
        ...attempt, paymentStatus: "failed", providerTransactionId: "987654"
      }),
      markPaymentSuccessful: async () => { throw new Error("must_not_mark_paid"); },
      markPaymentFailed: async () => { throw new Error("must_not_write_again"); }
    },
    provider: "flutterwave",
    reference: "nxf-12345678",
    transactionId: "987654",
    verify: async () => { verified++; return { verified: false }; }
  });
  assert.equal(result.failed, true);
  assert.equal(result.duplicate, true);
  assert.equal(verified, 0);
});
