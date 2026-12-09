const { neon } = require("@neondatabase/serverless");

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({
      ok: false,
      status: "method_not_allowed",
    });
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return res.status(503).json({
      ok: false,
      status: "database_not_configured",
      message: "The store database has not been connected yet.",
    });
  }

  try {
    const sql = neon(databaseUrl);
    await sql`SELECT 1 AS database_ready`;
    return res.status(200).json({
      ok: true,
      status: "connected",
    });
  } catch (_error) {
    // Do not expose connection strings, provider messages, or infrastructure details.
    return res.status(503).json({
      ok: false,
      status: "database_unavailable",
      message: "The store database is configured but not reachable.",
    });
  }
};
