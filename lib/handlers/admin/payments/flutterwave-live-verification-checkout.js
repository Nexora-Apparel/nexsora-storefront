"use strict";

const { database, setSecurityHeaders, rejectMethod, sameOrigin, currentAdmin } = require("../../../admin-auth");
const { initializeFlutterwaveLiveTestPayment, verifyFlutterwaveTransactionByReference } = require("../../../payments/provider-adapters");
const { createFlutterwaveLiveTestRepository, makeTestReference } = require("../../../payments/flutterwave-live-test-repository");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "POST"].includes(req.method)) return rejectMethod(res, ["GET", "POST"]);
  if (req.method === "POST" && !sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });
  if (process.env.NEXSORA_FLW_LIVE_TEST_LANE_ENABLED !== "true") {
    return res.status(404).json({ ok: false, error: "not_found" });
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
    if (req.method === "GET") {
      const requestedReference = String(req.query?.verifyReference || "").trim();
      if (requestedReference) {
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
          const attemptRows = await sql`SELECT count(*)::int AS count FROM flutterwave_live_test_payments`;
          const attemptsUsed = Number(attemptRows[0]?.count || 0);
          const attemptLimit = 2;
          return res.status(200).json({
            ok: true, purpose: "provider_reference_reconciliation",
            reference: requestedReference,
            ledgerStatus: reconciled?.status || existing.status,
            provider,
            attemptsUsed,
            attemptLimit,
            retryEligible: provider.found === false && reconciled?.status === "failed" && attemptsUsed < attemptLimit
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
      return res.status(200).json({
        ok: true, purpose: "isolated_payment_verification_only",
        reference: latest.reference, amount: "0.10", currency: "USD",
        status: latest.status, expiresAt: latest.expiresAt,
        createdAt: latest.createdAt, verifiedAt: latest.verifiedAt,
        providerLookupStatus: latest.providerLookupStatus,
        providerLookupCheckedAt: latest.providerLookupCheckedAt
      });
    }

    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ ok: false, error: "valid_email_required" });
    }
    const callbackUrl = process.env.NEXSORA_FLW_TEST_CALLBACK_URL || "https://shopnexsora.store/";
    let callback;
    try { callback = new URL(callbackUrl); } catch { return res.status(503).json({ ok: false, error: "test_callback_not_configured" }); }
    if (callback.protocol !== "https:" || callback.username || callback.password) {
      return res.status(503).json({ ok: false, error: "test_callback_not_configured" });
    }

    const previous = await repository.findLatest();
    const reference = makeTestReference();
    const record = await repository.create({ reference, email });
    if (!record) {
      return res.status(previous ? 409 : 503).json({
        ok: false, error: previous ? "test_retry_requires_recent_verified_not_found" : "test_record_not_created"
      });
    }

    try {
      const payment = await initializeFlutterwaveLiveTestPayment({
        amountMinor: 10, currency: "USD", email, reference, callbackUrl: callback.toString()
      });
      const saved = await repository.markInitiated(reference, payment.checkoutUrl);
      if (!saved) {
        await repository.markFailed(reference);
        return res.status(409).json({ ok: false, error: "test_attempt_expired" });
      }
      return res.status(201).json({
        ok: true,
        purpose: "isolated_payment_verification_only",
        reference,
        amount: "0.10",
        currency: "USD",
        expiresAt: record.expiresAt,
        checkoutUrl: payment.checkoutUrl
      });
    } catch (error) {
      await repository.markFailed(reference).catch(() => {});
      if (error?.code === "23505") return res.status(409).json({ ok: false, error: "another_test_payment_is_active" });
      console.error("flutterwave_live_test_initialization_failed", {
        errorName: String(error?.name || "Error").slice(0, 60),
        errorCode: String(error?.code || "UNCLASSIFIED").slice(0, 60),
        httpStatus: Number.isInteger(error?.httpStatus) ? error.httpStatus : null,
        providerStatus: typeof error?.providerStatus === "string" ? error.providerStatus : null,
        providerErrorCategory: typeof error?.providerErrorCategory === "string" ? error.providerErrorCategory : "unclassified_rejection",
        liveModeEnabled: process.env.FLW_USE_LIVE_KEY === "true",
        liveSecretConfigured: Boolean(process.env.FLW_LIVE_SECRET_KEY?.trim()),
        apiVersion: process.env.FLW_API_VERSION || "v3_default",
        testLaneEnabled: process.env.NEXSORA_FLW_LIVE_TEST_LANE_ENABLED === "true",
        normalCheckoutLocked: process.env.NEXSORA_CHECKOUT_READY !== "true" &&
          process.env.NEXSORA_ORDER_CREATION_READY !== "true"
      });
      return res.status(502).json({ ok: false, error: "test_payment_initialization_failed" });
    }
  } catch (error) {
    if (error?.code === "23505") return res.status(409).json({ ok: false, error: "test_lane_already_used" });
    console.error("flutterwave_live_test_endpoint_failed", {
      errorName: String(error?.name || "Error").slice(0, 60)
    });
    return res.status(503).json({ ok: false, error: "test_payment_unavailable" });
  }
};
