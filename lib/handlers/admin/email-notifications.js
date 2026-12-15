"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, database } = require("../../admin-products");
const { listOrderNotificationExceptions } = require("../../email/notification-exceptions");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;
    const rows = await listOrderNotificationExceptions({ sql: database(), limit: 100 });
    const summary = {
      uncertain: rows.filter(row => row.exception_type === "uncertain").length,
      failed: rows.filter(row => row.exception_type === "failed").length,
      retryable: rows.filter(row => row.exception_type === "retryable").length
    };
    return res.status(200).json({ ok: true, exceptions: rows, summary });
  } catch {
    return res.status(503).json({ ok: false, error: "email_notifications_unavailable" });
  }
};
