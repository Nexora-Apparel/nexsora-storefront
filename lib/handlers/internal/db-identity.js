"use strict";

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
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ ok: false, error: "method_not_allowed" });
  }

  // This route is intentionally usable only on this one Preview branch.
  // It exposes no credentials, schema, customer data, or query parameters.
  if (
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== "diagnostics/shared-db-identity-clean"
  ) {
    return res.status(404).json({ ok: false, error: "not_found" });
  }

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
      environment: "preview",
      branch: "diagnostics/shared-db-identity-clean",
      endpoint_id: endpointId
    });
  } catch {
    return res.status(503).json({ ok: false, error: "database_connection_unverified" });
  }
};

module.exports._test = { getNeonEndpointId };
