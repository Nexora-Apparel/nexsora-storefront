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
      findByProviderReference: async () => ({ ...attempt, paymentStatus: "successful" }),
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
