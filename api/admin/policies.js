const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../lib/admin-products");

const POLICY_KEYS = ["shipping", "returns", "privacy", "terms", "contact"];
const DEFAULT_TITLES = {
  shipping: "Shipping & delivery",
  returns: "Returns & refunds",
  privacy: "Privacy notice",
  terms: "Terms of service",
  contact: "Contact & customer support"
};

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "POST"].includes(req.method)) return rejectMethod(res, ["GET", "POST"]);
  try {
    const admin = await requireAdmin(req, res, req.method === "POST");
    if (!admin) return;
    const sql = database();

    if (req.method === "GET") {
      const rows = await sql`
        SELECT policy_key, title, body, is_published, updated_at
        FROM store_policies
        ORDER BY policy_key
      `;
      const byKey = new Map(rows.map((row) => [row.policy_key, row]));
      const policies = POLICY_KEYS.map((policyKey) => byKey.get(policyKey) || {
        policy_key: policyKey,
        title: DEFAULT_TITLES[policyKey],
        body: "",
        is_published: false,
        updated_at: null
      });
      return res.status(200).json({ ok: true, policies });
    }

    const policyKey = text(req.body?.policyKey, 30);
    const title = text(req.body?.title, 120);
    const body = typeof req.body?.body === "string" ? req.body.body.trim() : "";
    const isPublished = req.body?.isPublished === true;
    if (!POLICY_KEYS.includes(policyKey) || !title || body.length > 15000) {
      return res.status(400).json({ ok: false, error: "invalid_policy" });
    }
    if (isPublished && body.length < 40) {
      return res.status(400).json({ ok: false, error: "policy_content_required" });
    }

    const rows = await sql`
      INSERT INTO store_policies (policy_key, title, body, is_published, updated_by, updated_at)
      VALUES (${policyKey}, ${title}, ${body}, ${isPublished}, ${admin.id}, now())
      ON CONFLICT (policy_key) DO UPDATE SET
        title = EXCLUDED.title,
        body = EXCLUDED.body,
        is_published = EXCLUDED.is_published,
        updated_by = EXCLUDED.updated_by,
        updated_at = now()
      RETURNING policy_key, title, body, is_published, updated_at
    `;
    await sql`INSERT INTO audit_events (actor_admin_id, action, entity_type, metadata)
      VALUES (${admin.id}, 'store_policy_updated', 'store_policy', ${JSON.stringify({ policy_key: policyKey, is_published: isPublished, body_length: body.length })}::jsonb)`;
    return res.status(200).json({ ok: true, policy: rows[0] });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "policies_unavailable" });
  }
};
