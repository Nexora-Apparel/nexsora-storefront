const {
  database, setSecurityHeaders, rejectMethod, sameOrigin,
  hashPassword, createSession
} = require("../../../lib/admin-auth");
const { timingSafeEqual } = require("node:crypto");

function equalSecret(a, b) {
  const left = Buffer.from(String(a || ""));
  const right = Buffer.from(String(b || ""));
  return left.length > 0 && left.length === right.length && timingSafeEqual(left, right);
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });

  const setupSecret = process.env.NEXSORA_ADMIN_SETUP_TOKEN;
  if (!setupSecret || !equalSecret(req.headers["x-setup-token"], setupSecret)) {
    return res.status(403).json({ ok: false, error: "setup_not_authorized" });
  }

  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 14 || password.length > 200) {
    return res.status(400).json({ ok: false, error: "invalid_setup_input", message: "Use a valid email and a password of at least 14 characters." });
  }

  try {
    const sql = database();
    const existing = await sql`SELECT id FROM admin_users LIMIT 1`;
    if (existing.length) return res.status(409).json({ ok: false, error: "owner_already_initialized" });

    const passwordHash = await hashPassword(password);
    const created = await sql`
      INSERT INTO admin_users (email, password_hash, role)
      VALUES (${email}, ${passwordHash}, 'owner')
      RETURNING id, email, role
    `;
    await createSession(sql, created[0].id, res);
    await sql`
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      VALUES (${created[0].id}, 'owner_account_created', 'admin_user', ${created[0].id}, '{"method":"one_time_setup"}'::jsonb)
    `;
    return res.status(201).json({ ok: true, admin: created[0] });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "setup_unavailable" });
  }
};
