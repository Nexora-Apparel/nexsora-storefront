const { neon } = require("@neondatabase/serverless");
const { createHash, randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");

const scryptAsync = promisify(scrypt);
const COOKIE_NAME = "nexsora_admin_session";
const SESSION_HOURS = 12;

function database() {
  const connectionString = process.env.NEXSORA_DATABASE_URL || process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not configured");
  return neon(connectionString);
}

function setSecurityHeaders(res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
}

function rejectMethod(res, allowed) {
  res.setHeader("Allow", allowed.join(", "));
  return res.status(405).json({ ok: false, error: "method_not_allowed" });
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    const host = req.headers["x-forwarded-host"] || req.headers.host;
    return parsed.host === host && parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parseCookies(header = "") {
  return Object.fromEntries(header.split(";").map((part) => {
    const index = part.indexOf("=");
    if (index < 0) return ["", ""];
    const rawValue = part.slice(index + 1).trim();
    let value = rawValue;
    try { value = decodeURIComponent(rawValue); } catch { /* Preserve opaque cookie values when decoding is not possible. */ }
    return [part.slice(0, index).trim(), value];
  }).filter(([key]) => key));
}

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derived = await scryptAsync(password, salt, 64);
  return `scrypt:${salt.toString("hex")}:${Buffer.from(derived).toString("hex")}`;
}

async function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = String(stored || "").split(":");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, "hex");
  const actual = Buffer.from(await scryptAsync(password, Buffer.from(saltHex, "hex"), expected.length));
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function setSessionCookie(res, token, maxAge) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`);
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie", `${COOKIE_NAME}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

async function createSession(sql, adminId, res) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000);
  await sql`INSERT INTO admin_sessions (admin_user_id, token_hash, expires_at) VALUES (${adminId}, ${digest(token)}, ${expiresAt.toISOString()})`;
  setSessionCookie(res, token, SESSION_HOURS * 60 * 60);
}

async function currentAdmin(req, sql) {
  const token = parseCookies(req.headers.cookie)[COOKIE_NAME];
  if (!token || token.length > 128) return null;
  const rows = await sql`
    SELECT u.id, u.email, u.role
    FROM admin_sessions s
    JOIN admin_users u ON u.id = s.admin_user_id
    WHERE s.token_hash = ${digest(token)}
      AND s.expires_at > now()
      AND s.revoked_at IS NULL
      AND u.is_active = true
    LIMIT 1
  `;
  return rows[0] || null;
}

module.exports = {
  COOKIE_NAME, SESSION_HOURS, database, setSecurityHeaders, rejectMethod,
  sameOrigin, parseCookies, digest, hashPassword, verifyPassword,
  setSessionCookie, clearSessionCookie, createSession, currentAdmin
};
