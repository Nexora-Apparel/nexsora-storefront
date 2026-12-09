const { database, setSecurityHeaders, rejectMethod } = require("../../lib/admin-auth");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const sql = database();
    const rows = await sql`
      SELECT policy_key, title, body, updated_at
      FROM store_policies
      WHERE is_published = true
      ORDER BY policy_key
    `;
    return res.status(200).json({ ok: true, policies: rows });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "policies_unavailable" });
  }
};
