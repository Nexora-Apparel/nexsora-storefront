"use strict";

const { timingSafeEqual } = require("node:crypto");

function createPaymentExpiryReconciliationHandler(dependencies) {
  return async (req, res) => {
    const {
      database,
      setSecurityHeaders,
      rejectMethod,
      createCheckoutRepository,
      verifyFlutterwaveTransactionByReference,
      reconcilePayment
    } = dependencies;

    setSecurityHeaders(res);
    if (req.method !== "GET") return rejectMethod(res, ["GET"]);

    const expected = String(process.env.CRON_SECRET || "");
    const match = String(req.headers?.authorization || "").match(/^Bearer\\s+(.+)$/i);
    const supplied = match ? match[1] : "";
    if (!expected) return res.status(503).json({ ok: false, error: "payment_expiry_worker_not_configured" });
    const expectedBytes = Buffer.from(expected);
    const suppliedBytes = Buffer.from(supplied);
    if (expectedBytes.length !== suppliedBytes.length ||
        !timingSafeEqual(expectedBytes, suppliedBytes)) {
      return res.status(401).json({ ok: false, error: "unauthorized" });
    }

    try {
      const sql = database();
      const repository = createCheckoutRepository(sql);
      const attempts = await repository.findExpiredFlutterwaveAttempts({ ageMinutes: 15, limit: 25 });
      const summary = { scanned: attempts.length, markedFailed: 0, markedPaid: 0, stillPending: 0, errors: 0 };

      for (const attempt of attempts) {
        try {
          const lookup = await verifyFlutterwaveTransactionByReference(attempt.providerReference);
          if (!lookup?.found) {
            summary.stillPending++;
            continue;
          }
          const detailsMatch = lookup.referenceMatches === true &&
            Number(lookup.amountMinor) === Number(attempt.amountMinor) &&
            String(lookup.currency || "").trim() === String(attempt.currency || "").trim() &&
            typeof lookup.transactionId === "string" && /^\\d{1,30}$/.test(lookup.transactionId);
          if (!detailsMatch) {
            summary.stillPending++;
            continue;
          }

          if (lookup.status === "successful") {
            const result = await reconcilePayment({
              repository,
              provider: "flutterwave",
              reference: attempt.providerReference,
              transactionId: lookup.transactionId
            });
            if (result?.verified) summary.markedPaid++;
            else summary.stillPending++;
          } else if (lookup.status === "failed") {
            const failed = await repository.markPaymentFailed({
              reference: attempt.providerReference,
              provider: "flutterwave",
              transactionId: lookup.transactionId
            });
            if (failed) summary.markedFailed++;
            else summary.stillPending++;
          } else {
            summary.stillPending++;
          }
        } catch {
          summary.errors++;
        }
      }
      return res.status(200).json({ ok: true, ...summary });
    } catch {
      return res.status(503).json({ ok: false, error: "payment_expiry_worker_unavailable" });
    }
  };
}

module.exports = { createPaymentExpiryReconciliationHandler };
