const {
  database, setSecurityHeaders, rejectMethod, sameOrigin,
  verifyPassword, createSession
} = require("../../../admin-auth");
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
    await createSession(sql, user.id, res);
    await sql`UPDATE admin_users SET updated_at = now() WHERE id = ${user.id}`;
    await sql`
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id)
      VALUES (${user.id}, 'admin_login', 'admin_user', ${user.id})
    `;
    return res.status(200).json({ ok: true, admin: { id: user.id, email: user.email, role: user.role } });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "authentication_unavailable" });
  }
};
