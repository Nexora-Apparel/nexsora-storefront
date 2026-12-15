const {
  database, setSecurityHeaders, rejectMethod, sameOrigin,
  verifyPassword, digest, setSessionCookie
} = require("../../../admin-auth");
const { randomBytes } = require("node:crypto");
const { clientIp, consumeLimit } = require("../../../admin-rate-limit");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });

  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!email || email.length > 254 || password.length > 200) {
    return res.status(400).json({ ok: false, error: "invalid_credentials" });
  }

  try {
    const sql = database();
    const ip = clientIp(req);
    const [emailAllowed, ipAllowed] = await Promise.all([
      consumeLimit(sql, `login:email:${email}`, 8, 900),
      consumeLimit(sql, `login:ip:${ip}`, 30, 900)
    ]);
    if (!emailAllowed || !ipAllowed) {
      res.setHeader("Retry-After", "900");
      return res.status(429).json({ ok: false, error: "authentication_rate_limited" });
    }

    const rows = await sql`SELECT id, email, role, password_hash FROM admin_users WHERE email = ${email} AND is_active = true LIMIT 1`;
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ ok: false, error: "invalid_credentials" });
    }

    const sessionToken = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();
    // Update, session creation and audit are committed as one statement.
    const authenticated = await sql`
      WITH active_user AS (
        UPDATE admin_users SET updated_at = now()
        WHERE id = ${user.id} AND is_active = true
        RETURNING id, email, role
      ),
      new_session AS (
        INSERT INTO admin_sessions (admin_user_id, token_hash, expires_at)
        SELECT id, ${digest(sessionToken)}, ${expiresAt}::timestamptz
        FROM active_user
        RETURNING admin_user_id
      ),
      audit AS (
        INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id)
        SELECT id, 'admin_login', 'admin_user', id FROM active_user
        RETURNING id
      )
      SELECT active_user.id, active_user.email, active_user.role
      FROM active_user
      JOIN new_session ON new_session.admin_user_id = active_user.id
      CROSS JOIN audit
    `;
    if (!authenticated.length) return res.status(401).json({ ok: false, error: "invalid_credentials" });

    setSessionCookie(res, sessionToken, 12 * 60 * 60);
    return res.status(200).json({ ok: true, admin: authenticated[0] });
  } catch (error) {
    const missingDatabase = !process.env.NEXSORA_DATABASE_URL && !process.env.DATABASE_URL;
    console.error("[admin-auth-login] authentication backend unavailable", { missingDatabase, message: String(error?.message || "unknown_error") });
    return res.status(503).json({ ok: false, error: missingDatabase ? "database_environment_missing" : "authentication_unavailable" });
  }
};
