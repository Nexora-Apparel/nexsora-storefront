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
    const incomingTransactionId = String(transactionId || "");
    const savedTransactionId = String(attempt.providerTransactionId || "");
    if (incomingTransactionId && incomingTransactionId !== savedTransactionId) {
      throw new Error("payment_state_transition_conflict");
    }
    return { verified: true, duplicate: true, orderId: attempt.orderId, paymentAttemptId: attempt.paymentAttemptId };
  }
  if (attempt.paymentStatus === "failed") {
    if (provider === "flutterwave" &&
        String(transactionId || "") === String(attempt.providerTransactionId || "")) {
      return {
        verified: false, failed: true, duplicate: true,
        orderId: attempt.orderId, paymentAttemptId: attempt.paymentAttemptId
      };
    }
    throw new Error("payment_state_transition_conflict");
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
  if (!result?.verified) {
    const failedTransactionId = String(result?.providerTransactionId || transactionId || "");
    if (provider === "flutterwave" && result?.status === "failed" &&
        result.transactionDetailsMatch === true && /^\d{1,30}$/.test(failedTransactionId) &&
        typeof repository.markPaymentFailed === "function") {
      const failed = await repository.markPaymentFailed({ reference, provider, transactionId: failedTransactionId });
      if (failed) {
        return {
          verified: false, failed: true, duplicate: false,
          orderId: failed.orderId || attempt.orderId,
          paymentAttemptId: failed.paymentAttemptId || attempt.paymentAttemptId
        };
      }
      const latest = await repository.findByProviderReference(reference);
      if (latest?.provider === provider && latest.paymentStatus === "failed" &&
          String(latest.providerTransactionId || "") === failedTransactionId) {
        return {
          verified: false, failed: true, duplicate: true,
          orderId: latest.orderId || attempt.orderId,
          paymentAttemptId: latest.paymentAttemptId || attempt.paymentAttemptId
        };
      }
    }
    return { verified: false, duplicate: false, status: result?.status || "unknown" };
  }

  const verifiedTransactionId = String(result.providerTransactionId || transactionId || "");
  const saved = await repository.markPaymentSuccessful({
    reference,
    provider,
    transactionId: verifiedTransactionId
  });
  if (!saved) {
    // A concurrent webhook may have completed this exact payment after our
    // initial read but before the conditional state transition. Re-read the
    // persisted attempt and classify only the same verified transaction as a
    // duplicate; a different transaction remains a hard conflict.
    const latest = await repository.findByProviderReference(reference);
    if (latest?.provider === provider &&
        latest.paymentStatus === "successful" &&
        String(latest.providerTransactionId || "") === verifiedTransactionId) {
      return {
        verified: true,
        duplicate: true,
        orderId: latest.orderId || attempt.orderId,
        paymentAttemptId: latest.paymentAttemptId || attempt.paymentAttemptId
      };
    }
    throw new Error("payment_state_transition_conflict");
  }
  return {
    verified: true,
    duplicate: false,
    orderId: saved.orderId || attempt.orderId,
    paymentAttemptId: attempt.paymentAttemptId
  };
}

module.exports = { reconcilePayment };
