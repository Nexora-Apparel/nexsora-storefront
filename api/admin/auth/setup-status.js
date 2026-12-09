const { database, setSecurityHeaders, rejectMethod } = require("../../../lib/admin-auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const sql = database();
    const rows = await sql`SELECT EXISTS (SELECT 1 FROM admin_users) AS initialized`;
    return res.status(200).json({ ok: true, initialized: Boolean(rows[0]?.initialized) });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "setup_status_unavailable" });
  }
};
