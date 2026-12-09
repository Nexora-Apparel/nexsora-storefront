const { createHash } = require("node:crypto");

function hashKey(value) {
  return createHash("sha256").update(String(value)).digest("hex");
}

function clientIp(req) {
  const real = String(req.headers["x-real-ip"] || "").trim();
  if (real) return real.slice(0, 128);
  const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
  return (forwarded || "unknown").slice(0, 128);
}

// Atomic fixed-window counter. A missing RETURNING row means the key is already over limit.
async function consumeLimit(sql, key, limit, window) {
  const rows = await sql`
    INSERT INTO admin_auth_attempt_limits (key_hash, window_started_at, attempts, updated_at)
    VALUES (${hashKey(key)}, now(), 1, now())
    ON CONFLICT (key_hash) DO UPDATE SET
      attempts = CASE
        WHEN admin_auth_attempt_limits.window_started_at < now() - (${window} || ' seconds')::interval
        THEN 1 ELSE admin_auth_attempt_limits.attempts + 1 END,
      window_started_at = CASE
        WHEN admin_auth_attempt_limits.window_started_at < now() - (${window} || ' seconds')::interval
        THEN now() ELSE admin_auth_attempt_limits.window_started_at END,
      updated_at = now()
    WHERE admin_auth_attempt_limits.window_started_at < now() - (${window} || ' seconds')::interval
       OR admin_auth_attempt_limits.attempts < ${limit}
    RETURNING attempts
  `;
  return rows.length > 0;
}

module.exports = { clientIp, consumeLimit };
