"use strict";

const crypto = require("node:crypto");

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

function isDiagnosticEnabled(env) {
  return Boolean(
    env &&
    env.VERCEL_ENV === "production" &&
    env.VERCEL_GIT_COMMIT_REF === "main" &&
    env.NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_ENABLED === "true" &&
    typeof env.NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN === "string" &&
    env.NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN.length >= 32 &&
    typeof env.NEXSORA_EXPECTED_PRODUCTION_NEON_ENDPOINT_ID === "string" &&
    /^ep-[a-z0-9-]+$/.test(env.NEXSORA_EXPECTED_PRODUCTION_NEON_ENDPOINT_ID)
  );
}

function hasValidBearerToken(req, expectedToken) {
  const header = req && req.headers
    ? (req.headers.authorization || req.headers.Authorization)
    : "";
  const match = /^Bearer\s+(.+)$/i.exec(String(header || ""));
  if (!match || typeof expectedToken !== "string" || !expectedToken) return false;
  const supplied = Buffer.from(match[1], "utf8");
  const expected = Buffer.from(expectedToken, "utf8");
  return supplied.length === expected.length && crypto.timingSafeEqual(supplied, expected);
}

module.exports = async function productionDatabaseIdentityDiagnostic(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const env = process.env;
  if (!isDiagnosticEnabled(env)) {
    return res.status(404).json({ ok: false, error: "not_found" });
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  if (!hasValidBearerToken(req, env.NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN)) {
    return res.status(404).json({ ok: false, error: "not_found" });
  }

  const connectionString = env.DATABASE_URL;
  const endpointId = getNeonEndpointId(connectionString);
  if (!endpointId) {
    return res.status(503).json({ ok: false, error: "database_provider_unrecognized" });
  }

  try {
    const { neon } = require("@neondatabase/serverless");
    const sql = neon(connectionString);
    const result = await sql`SELECT 1 AS connected`;
    if (!result || Number(result[0]?.connected) !== 1) {
      return res.status(503).json({ ok: false, error: "database_connection_unverified" });
    }

    const expectedEndpointId = env.NEXSORA_EXPECTED_PRODUCTION_NEON_ENDPOINT_ID;
    const endpointMatchesExpected = endpointId === expectedEndpointId;
    return res.status(endpointMatchesExpected ? 200 : 409).json({
      ok: endpointMatchesExpected,
      connection_verified: true,
      environment: "production",
      git_branch: "main",
      endpoint_id: endpointId,
      expected_endpoint_id: expectedEndpointId,
      endpoint_matches_expected: endpointMatchesExpected
    });
  } catch {
    return res.status(503).json({ ok: false, error: "database_connection_unverified" });
  }
};

module.exports._test = {
  getNeonEndpointId,
  isDiagnosticEnabled,
  hasValidBearerToken
};
