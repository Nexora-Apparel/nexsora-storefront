"use strict";

const { createHash, timingSafeEqual } = require("node:crypto");

function tokenMatches(provided, expected) {
  if (typeof provided !== "string" || typeof expected !== "string" || !provided || !expected) return false;
  const left = createHash("sha256").update(provided).digest();
  const right = createHash("sha256").update(expected).digest();
  return timingSafeEqual(left, right);
}

function getNeonEndpointId(connectionString) {
  let hostname;
  try {
    hostname = new URL(connectionString).hostname.toLowerCase();
  } catch {
    return null;
  }
  if (!hostname.endsWith(".neon.tech")) return null;
  const match = hostname.match(/^(ep-[a-z0-9-]+?)(?:-pooler)?\./);
  return match ? match[1] : null;
}

module.exports = async function databaseIdentityDiagnostic(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  const expectedToken = process.env.NEXSORA_DB_IDENTITY_DIAGNOSTIC_TOKEN;
  if (!expectedToken) return res.status(404).json({ ok: false, error: "not_found" });

  const authorization = String(req.headers.authorization || "");
  const suppliedToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!tokenMatches(suppliedToken, expectedToken)) {
    return res.status(404).json({ ok: false, error: "not_found" });
  }

  // Deliberately inspect DATABASE_URL, not NEXSORA_DATABASE_URL. This diagnostic
  // runs on a separate Preview branch with no branch-scoped DB override, so it
  // resolves the same shared variable that Production receives.
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return res.status(503).json({ ok: false, error: "database_not_configured" });

  const endpointId = getNeonEndpointId(connectionString);
  if (!endpointId) return res.status(503).json({ ok: false, error: "database_provider_unrecognized" });

  try {
    const { neon } = require("@neondatabase/serverless");
    const sql = neon(connectionString);
    const result = await sql`SELECT 1 AS connected`;
    if (!result || Number(result[0]?.connected) !== 1) {
      return res.status(503).json({ ok: false, error: "database_connection_unverified" });
    }
    return res.status(200).json({
      ok: true,
      connection_verified: true,
      endpoint_id: endpointId
    });
  } catch {
    return res.status(503).json({ ok: false, error: "database_connection_unverified" });
  }
};

module.exports._test = { tokenMatches, getNeonEndpointId };
