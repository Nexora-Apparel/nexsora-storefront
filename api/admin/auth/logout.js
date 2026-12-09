const {
  database, setSecurityHeaders, rejectMethod, sameOrigin,
  parseCookies, digest, clearSessionCookie
} = require("../../../lib/admin-auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });
  clearSessionCookie(res);
  try {
    const token = parseCookies(req.headers.cookie)["nexsora_admin_session"];
    if (token && token.length <= 128) {
      await database()`UPDATE admin_sessions SET revoked_at = now() WHERE token_hash = ${digest(token)} AND revoked_at IS NULL`;
    }
    return res.status(200).json({ ok: true });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "logout_unavailable" });
  }
};
