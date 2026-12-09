const { database, setSecurityHeaders, rejectMethod, currentAdmin } = require("../../../lib/admin-auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await currentAdmin(req, database());
    if (!admin) return res.status(401).json({ ok: false, authenticated: false });
    return res.status(200).json({ ok: true, authenticated: true, admin });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "session_unavailable" });
  }
};
