"use strict";

const { database, setSecurityHeaders, rejectMethod, currentAdmin } = require("../../../admin-auth");
const { verifyFlutterwaveTransactionByReference } = require("../../../payments/provider-adapters");
const { createFlutterwaveLiveTestRepository } = require("../../../payments/flutterwave-live-test-repository");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  if (process.env.NEXSORA_FLW_LIVE_TEST_LANE_ENABLED !== "true") {
    return res.status(404).json({ ok: false, error: "payment_diagnostics_not_configured" });
  }
  if (process.env.NEXSORA_CHECKOUT_READY === "true" ||
      process.env.NEXSORA_ORDER_CREATION_READY === "true") {
    return res.status(409).json({ ok: false, error: "normal_checkout_must_remain_locked" });
  }

  try {
    const sql = database();
    const admin = await currentAdmin(req, sql);
    if (!admin) return res.status(401).json({ ok: false, error: "authentication_required" });
    const repository = createFlutterwaveLiveTestRepository(sql);

    const requestedReference = String(req.query?.verifyReference || "").trim();
    if (requestedReference) {
      if (!/^nxflt-[a-f0-9]{32}$/.test(requestedReference)) {
        return res.status(400).json({ ok: false, error: "invalid_test_reference" });
      }
      const existing = await repository.findByReference(requestedReference);
      if (!existing) return res.status(404).json({ ok: false, error: "test_reference_not_found" });
      try {
        const provider = await verifyFlutterwaveTransactionByReference(requestedReference);
        if (provider.found) {
          await repository.recordProviderLookup(requestedReference, "found");
          if (provider.referenceMatches && provider.status === "successful" &&
              provider.amountMinor === 10 && provider.currency === "USD" &&
              provider.transactionId) {
            await repository.markReconciledSuccessful({
              reference: requestedReference, transactionId: provider.transactionId
            });
          }
        } else {
          await repository.recordProviderLookup(requestedReference, "not_found");
        }
        const reconciled = await repository.findByReference(requestedReference);
        const countRows = await sql`SELECT count(*)::int AS count FROM flutterwave_live_test_payments`;
        const attemptsUsed = Number(countRows[0]?.count || 0);
        const attemptLimit = 2;
        return res.status(200).json({
          ok: true, purpose: "provider_reference_reconciliation",
          reference: requestedReference,
          ledgerStatus: reconciled?.status || existing.status,
          provider,
          attemptsUsed,
          attemptLimit,
          retryEligible: false
        });
      } catch (error) {
        console.error("flutterwave_live_test_reference_lookup_failed", {
          errorCode: String(error?.code || "UNCLASSIFIED").slice(0, 60),
          httpStatus: Number.isInteger(error?.httpStatus) ? error.httpStatus : null
        });
        return res.status(502).json({ ok: false, error: "provider_reference_lookup_failed" });
      }
    }

    const latest = await repository.findLatest();
    if (!latest) return res.status(404).json({ ok: false, error: "test_payment_not_found" });
    const countRows = await sql`SELECT count(*)::int AS count FROM flutterwave_live_test_payments`;
    return res.status(200).json({
      ok: true, purpose: "isolated_payment_verification_only",
      reference: latest.reference, amount: "0.10", currency: "USD",
      status: latest.status, expiresAt: latest.expiresAt,
      createdAt: latest.createdAt, verifiedAt: latest.verifiedAt,
      providerLookupStatus: latest.providerLookupStatus,
      providerLookupCheckedAt: latest.providerLookupCheckedAt,
      attemptsUsed: Number(countRows[0]?.count || 0),
      attemptLimit: 2,
      paymentInitializationEnabled: false
    });
  } catch (error) {
    console.error("flutterwave_live_test_endpoint_failed", {
      errorName: String(error?.name || "Error").slice(0, 60),
      errorCode: String(error?.code || "UNCLASSIFIED").slice(0, 60)
    });
    return res.status(503).json({ ok: false, error: "payment_diagnostics_unavailable" });
  }
};
