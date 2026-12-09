const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");

const REVIEW_STATES = new Set(["pending", "published", "rejected", "flagged"]);

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "PATCH"].includes(req.method)) return rejectMethod(res, ["GET", "PATCH"]);
  try {
    const admin = await requireAdmin(req, res, req.method === "PATCH");
    if (!admin) return;
    const sql = database();

    if (req.method === "GET") {
      const status = text(req.query?.status, 20);
      const rating = Number(req.query?.rating || 0);
      const search = text(req.query?.q, 100);
      if (status && !REVIEW_STATES.has(status)) return res.status(400).json({ ok: false, error: "invalid_review_status" });
      if (rating && (!Number.isInteger(rating) || rating < 1 || rating > 5)) return res.status(400).json({ ok: false, error: "invalid_rating" });
      const rows = await sql`
        SELECT r.id, r.product_id, p.name AS product_name, p.slug AS product_slug,
          r.customer_name, r.customer_email, r.rating, r.review_text, r.status,
          r.verification_status, r.verified_at, r.owner_reply, r.owner_replied_at,
          r.created_at, r.updated_at
        FROM reviews r
        JOIN products p ON p.id = r.product_id
        WHERE (${status} = '' OR r.status::text = ${status})
          AND (${rating} = 0 OR r.rating = ${rating})
          AND (${search} = '' OR r.customer_name ILIKE ${'%' + search + '%'}
            OR r.customer_email ILIKE ${'%' + search + '%'}
            OR p.name ILIKE ${'%' + search + '%'})
        ORDER BY CASE r.status WHEN 'pending' THEN 0 WHEN 'flagged' THEN 1 ELSE 2 END,
          r.created_at DESC
        LIMIT 200
      `;
      return res.status(200).json({ ok: true, reviews: rows });
    }

    const id = text(req.body?.id, 64);
    const status = text(req.body?.status, 20);
    const reply = typeof req.body?.ownerReply === "string" ? req.body.ownerReply.trim() : null;
    if (!/^[0-9a-f-]{36}$/i.test(id) || (status && !REVIEW_STATES.has(status)) ||
        (reply !== null && reply.length > 2000)) {
      return res.status(400).json({ ok: false, error: "invalid_review_update" });
    }
    if (!status && reply === null) return res.status(400).json({ ok: false, error: "no_review_changes" });

    const rows = await sql`
      UPDATE reviews SET
        status = COALESCE(${status || null}::review_status, status),
        owner_reply = CASE WHEN ${reply !== null} THEN NULLIF(${reply}, '') ELSE owner_reply END,
        owner_replied_at = CASE WHEN ${reply !== null} AND NULLIF(${reply}, '') IS NOT NULL THEN now()
          WHEN ${reply !== null} THEN NULL ELSE owner_replied_at END,
        updated_at = now()
      WHERE id = ${id}
      RETURNING id, product_id, status, owner_reply, owner_replied_at, updated_at
    `;
    if (!rows.length) return res.status(404).json({ ok: false, error: "review_not_found" });
    await sql`
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      VALUES (${admin.id}, 'review_moderated', 'review', ${id},
        ${JSON.stringify({ status: status || null, reply_changed: reply !== null })}::jsonb)
    `;
    return res.status(200).json({ ok: true, review: rows[0] });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "reviews_unavailable" });
  }
};
