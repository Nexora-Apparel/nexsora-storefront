"use strict";

const { verifyPayment } = require("./provider-adapters");

async function reconcilePayment({ repository, provider, reference, transactionId, env = process.env, verify = verifyPayment }) {
  if (!repository || typeof repository.findByProviderReference !== "function" ||
      typeof repository.markPaymentSuccessful !== "function") {
    throw new TypeError("Payment reconciliation repository is not configured");
  }
  if (!["paystack", "flutterwave"].includes(provider) ||
      typeof reference !== "string" || !reference.trim()) {
    throw new TypeError("Invalid payment reconciliation reference");
  }
  const attempt = await repository.findByProviderReference(reference);
  if (!attempt) throw new Error("payment_attempt_not_found");
  if (attempt.provider !== provider) throw new Error("payment_provider_mismatch");
  if (attempt.paymentStatus === "successful") {
    return { verified: true, duplicate: true, orderId: attempt.orderId, paymentAttemptId: attempt.paymentAttemptId };
  }
  if (!["pending", "initiated"].includes(attempt.paymentStatus)) {
    throw new Error("payment_attempt_not_reconcilable");
  }

  const result = await verify({
    provider,
    reference,
    transactionId,
    expectedAmountMinor: Number(attempt.amountMinor),
    expectedCurrency: String(attempt.currency).trim()
  }, env);
  if (!result?.verified) return { verified: false, duplicate: false };

  const saved = await repository.markPaymentSuccessful({
    reference,
    provider,
    transactionId: String(result.providerTransactionId || transactionId || "")
  });
  if (!saved) throw new Error("payment_state_transition_conflict");
  return {
    verified: true,
    duplicate: false,
    orderId: saved.orderId || attempt.orderId,
    paymentAttemptId: attempt.paymentAttemptId
  };
}

module.exports = { reconcilePayment };
"use strict";

const { verifyPayment } = require("./provider-adapters");

async function reconcilePayment({ repository, provider, reference, transactionId, env = process.env, verify = verifyPayment }) {
  if (!repository || typeof repository.findByProviderReference !== "function" ||
      typeof repository.markPaymentSuccessful !== "function") {
    throw new TypeError("Payment reconciliation repository is not configured");
  }
  if (!["paystack", "flutterwave"].includes(provider) ||
      typeof reference !== "string" || !reference.trim()) {
    throw new TypeError("Invalid payment reconciliation reference");
  }
  const attempt = await repository.findByProviderReference(reference);
  if (!attempt) throw new Error("payment_attempt_not_found");
  if (attempt.provider !== provider) throw new Error("payment_provider_mismatch");
  if (attempt.paymentStatus === "successful") {
    return { verified: true, duplicate: true, orderId: attempt.orderId, paymentAttemptId: attempt.paymentAttemptId };
  }
  if (!["pending", "initiated"].includes(attempt.paymentStatus)) {
    throw new Error("payment_attempt_not_reconcilable");
  }

  const result = await verify({
    provider,
    reference,
    transactionId,
    expectedAmountMinor: Number(attempt.amountMinor),
    expectedCurrency: String(attempt.currency).trim()
  }, env);
  if (!result?.verified) return { verified: false, duplicate: false };

  const saved = await repository.markPaymentSuccessful({
    reference,
    provider,
    transactionId: String(result.providerTransactionId || transactionId || "")
  });
  if (!saved) throw new Error("payment_state_transition_conflict");
  return {
    verified: true,
    duplicate: false,
    orderId: saved.orderId || attempt.orderId,
    paymentAttemptId: attempt.paymentAttemptId
  };
}

module.exports = { reconcilePayment };
