const {
  database, setSecurityHeaders, rejectMethod, sameOrigin,
  hashPassword, digest, setSessionCookie
} = require("../../../../admin-auth");
const { randomBytes, timingSafeEqual } = require("node:crypto");
const { clientIp, consumeLimit } = require("../../../../admin-rate-limit");

function equalSecret(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });

  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 14 || password.length > 200) {
    return res.status(400).json({ ok: false, error: "invalid_setup_input", message: "Use a valid email and a password of at least 14 characters." });
  }

  try {
    const sql = database();
    const allowed = await consumeLimit(sql, `setup:ip:${clientIp(req)}`, 5, 3600);
    if (!allowed) {
      res.setHeader("Retry-After", "3600");
      return res.status(429).json({ ok: false, error: "setup_rate_limited" });
    }

    const setupSecret = process.env.NEXSORA_ADMIN_SETUP_TOKEN;
    if (!setupSecret || !equalSecret(req.headers["x-setup-token"], setupSecret)) {
      return res.status(403).json({ ok: false, error: "setup_not_authorized" });
    }

    const passwordHash = await hashPassword(password);
    const sessionToken = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + 12 * 60 * 60 * 1000).toISOString();

    // One PostgreSQL statement is the transaction boundary: if session or audit
    // insertion fails, the owner row is rolled back as well.
    const created = await sql`
      WITH setup_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(hashtext('nexsora_owner_setup'))
      ),
      new_admin AS (
        INSERT INTO admin_users (email, password_hash, role)
        SELECT ${email}, ${passwordHash}, 'owner' FROM setup_lock
        WHERE NOT EXISTS (SELECT 1 FROM admin_users)
        RETURNING id, email, role
      ),
      new_session AS (
        INSERT INTO admin_sessions (admin_user_id, token_hash, expires_at)
        SELECT id, ${digest(sessionToken)}, ${expiresAt}::timestamptz
        FROM new_admin
        RETURNING admin_user_id
      ),
      audit AS (
        INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
        SELECT id, 'owner_account_created', 'admin_user', id, '{"method":"one_time_setup"}'::jsonb
        FROM new_admin
        RETURNING id
      )
      SELECT new_admin.id, new_admin.email, new_admin.role
      FROM new_admin
      JOIN new_session ON new_session.admin_user_id = new_admin.id
      CROSS JOIN audit
    `;

    if (!created.length) {
      const existing = await sql`SELECT id FROM admin_users LIMIT 1`;
      if (existing.length) return res.status(409).json({ ok: false, error: "owner_already_initialized" });
      return res.status(503).json({ ok: false, error: "setup_unavailable" });
    }

    setSessionCookie(res, sessionToken, 12 * 60 * 60);
    return res.status(201).json({ ok: true, admin: created[0] });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "setup_unavailable" });
  }
};
