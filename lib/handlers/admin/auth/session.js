const { database, setSecurityHeaders, rejectMethod, currentAdmin, parseCookies, COOKIE_NAME } = require("../../../admin-auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const cookiePresent = Boolean(parseCookies(req.headers.cookie)[COOKIE_NAME]);
    const admin = await currentAdmin(req, database());
    if (!admin) return res.status(401).json({ ok: false, authenticated: false, cookiePresent });
    return res.status(200).json({ ok: true, authenticated: true, admin });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "session_unavailable" });
  }
};
