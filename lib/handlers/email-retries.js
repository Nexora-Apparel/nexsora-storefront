"use strict";

const { timingSafeEqual } = require("node:crypto");
const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { processDueOrderNotifications } = require("../email/order-notifications");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);

  const expected = String(process.env.CRON_SECRET || "");
  const authorization = String(req.headers?.authorization || "");
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const supplied = match ? match[1] : "";
  if (!expected) return res.status(503).json({ ok: false, error: "retry_worker_not_configured" });

  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
    return res.status(401).json({ ok: false, error: "unauthorized" });
  }

  try {
    const result = await processDueOrderNotifications({ sql: database(), limit: 5 });
    return res.status(200).json({ ok: true, ...result });
  } catch {
    return res.status(503).json({ ok: false, error: "email_retry_worker_unavailable" });
  }
};
