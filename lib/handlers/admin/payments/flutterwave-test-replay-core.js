"use strict";

const TRANSACTION_ID = "10690323";
const REPLAY_URL = "https://api.flutterwave.com/v3/transactions/10690323/resend-hook?wait=1";

function createFlutterwaveTestReplayHandler(dependencies = {}) {
  const {
    setSecurityHeaders = () => {},
    rejectMethod = (res, allowed) => {
      res.setHeader("Allow", allowed.join(", "));
      return res.status(405).json({ ok: false, error: "method_not_allowed" });
    },
    requireAdmin,
    fetchImpl = globalThis.fetch,
    env = process.env
  } = dependencies;

  if (typeof requireAdmin !== "function" || typeof fetchImpl !== "function") {
    throw new TypeError("Flutterwave replay dependencies are incomplete");
  }

  return async function handleFlutterwaveTestReplay(req, res) {
    setSecurityHeaders(res);
    if (req.method !== "POST") return rejectMethod(res, ["POST"]);

    try {
      const admin = await requireAdmin(req, res, true);
      if (!admin) return;
      if (admin.role !== "owner") {
        return res.status(403).json({ ok: false, error: "owner_role_required" });
      }
      if (env.VERCEL_ENV !== "preview" || env.FLW_USE_LIVE_KEY === "true") {
        return res.status(404).json({ ok: false, error: "preview_test_replay_unavailable" });
      }

      const secret = String(env.FLW_SECRET_KEY || "").trim();
      if (!secret || !secret.startsWith("FLWSECK_TEST-")) {
        return res.status(503).json({ ok: false, error: "flutterwave_test_secret_not_configured" });
      }

      const response = await fetchImpl(REPLAY_URL, {
        method: "POST",
        headers: {
          Authorization: "Bearer " + secret,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(15000)
      });
      let payload = {};
      try { payload = await response.json(); } catch {}
      if (!response.ok || payload.status !== "success") {
        console.warn("flutterwave_test_replay_rejected", {
          httpStatus: response.status,
          providerStatus: String(payload.status || "missing").slice(0, 30)
        });
        return res.status(502).json({
          ok: false,
          error: "flutterwave_replay_rejected",
          providerHttpStatus: response.status,
          providerStatus: String(payload.status || "unknown").slice(0, 30)
        });
      }

      console.info("flutterwave_test_replay_requested", {
        transactionId: TRANSACTION_ID,
        providerStatus: "success"
      });
      return res.status(200).json({
        ok: true,
        transactionId: TRANSACTION_ID,
        providerStatus: "success",
        message: "Flutterwave accepted the test webhook resend. Verify receipt in application logs."
      });
    } catch (error) {
      console.error("flutterwave_test_replay_error", {
        errorName: String(error?.name || "Error").slice(0, 50)
      });
      return res.status(502).json({ ok: false, error: "flutterwave_replay_unavailable" });
    }
  };
}

module.exports = { createFlutterwaveTestReplayHandler, TRANSACTION_ID };
