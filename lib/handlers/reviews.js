const { createHash } = require("node:crypto");
const { database, setSecurityHeaders, rejectMethod, sameOrigin } = require("../admin-auth");

function clean(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "POST"].includes(req.method)) return rejectMethod(res, ["GET", "POST"]);
  try {
    const sql = database();

    if (req.method === "GET") {
      const slug = clean(req.query?.slug, 160);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return res.status(400).json({ ok: false, error: "invalid_product" });
      }
      const products = await sql`
        SELECT id, name FROM products
        WHERE slug = ${slug} AND publish_status = 'published'
        LIMIT 1
      `;
      if (!products.length) return res.status(404).json({ ok: false, error: "product_not_found" });
      const product = products[0];
      const aggregate = await sql`
        SELECT COUNT(*)::int AS review_count,
          COALESCE(ROUND(AVG(rating)::numeric, 1), 0)::numeric(3,1) AS average_rating
        FROM reviews
        WHERE product_id = ${product.id} AND status = 'published'
      `;
      const reviews = await sql`
        SELECT customer_name, rating, review_text, owner_reply, owner_replied_at, created_at,
          (verification_status = 'verified-purchase' AND verified_at IS NOT NULL) AS verified_purchase
        FROM reviews
        WHERE product_id = ${product.id} AND status = 'published'
        ORDER BY created_at DESC
        LIMIT 50
      `;
      res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
      return res.status(200).json({ ok: true, productId: product.id, ...aggregate[0], reviews });
    }

    if (!sameOrigin(req)) return res.status(403).json({ ok: false, error: "origin_rejected" });
    const body = req.body || {};
    // Honeypot: bots commonly fill hidden fields; respond generically without storing.
    if (clean(body.website, 200)) return res.status(200).json({ ok: true, submitted: true });
    const productId = clean(body.productId, 36);
    const name = clean(body.name, 80);
    const email = clean(body.email, 254).toLowerCase();
    const reviewText = clean(body.reviewText, 2000);
    const rating = Number(body.rating);
    if (!/^[0-9a-f-]{36}$/i.test(productId) || name.length < 2 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        !Number.isInteger(rating) || rating < 1 || rating > 5 ||
        reviewText.length < 20 || reviewText.length > 2000) {
      return res.status(400).json({ ok: false, error: "invalid_review" });
    }

    const product = await sql`
      SELECT id FROM products WHERE id = ${productId} AND publish_status = 'published' LIMIT 1
    `;
    if (!product.length) return res.status(404).json({ ok: false, error: "product_not_found" });

    const forwarded = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim();
    const ip = forwarded || String(req.headers["x-real-ip"] || "unknown").trim();
    const emailLimitKey = hash("email|" + email);
    const ipLimitKey = hash("ip|" + ip);
    const emailLimits = await sql`
      INSERT INTO review_submission_limits (key_hash, window_started_at, attempts, updated_at)
      VALUES (${emailLimitKey}, now(), 1, now())
      ON CONFLICT (key_hash) DO UPDATE SET
        attempts = CASE WHEN review_submission_limits.window_started_at < now() - interval '1 hour'
          THEN 1 ELSE review_submission_limits.attempts + 1 END,
        window_started_at = CASE WHEN review_submission_limits.window_started_at < now() - interval '1 hour'
          THEN now() ELSE review_submission_limits.window_started_at END,
        updated_at = now()
      RETURNING attempts
    `;
    const ipLimits = await sql`
      INSERT INTO review_submission_limits (key_hash, window_started_at, attempts, updated_at)
      VALUES (${ipLimitKey}, now(), 1, now())
      ON CONFLICT (key_hash) DO UPDATE SET
        attempts = CASE WHEN review_submission_limits.window_started_at < now() - interval '1 hour'
          THEN 1 ELSE review_submission_limits.attempts + 1 END,
        window_started_at = CASE WHEN review_submission_limits.window_started_at < now() - interval '1 hour'
          THEN now() ELSE review_submission_limits.window_started_at END,
        updated_at = now()
      RETURNING attempts
    `;
    if (emailLimits[0].attempts > 3 || ipLimits[0].attempts > 10) {
      res.setHeader("Retry-After", "3600");
      return res.status(429).json({ ok: false, error: "review_rate_limited" });
    }

    const duplicate = await sql`
      SELECT id FROM reviews
      WHERE product_id = ${productId} AND lower(customer_email) = ${email}
        AND created_at > now() - interval '90 days'
      LIMIT 1
    `;
    if (duplicate.length) return res.status(409).json({ ok: false, error: "review_already_submitted" });

    const inserted = await sql`
      INSERT INTO reviews (product_id, customer_name, customer_email, rating, review_text,
        status, verification_status)
      VALUES (${productId}, ${name}, ${email}, ${rating}, ${reviewText},
        'pending', 'unverified')
      RETURNING id, created_at
    `;
    return res.status(201).json({ ok: true, submitted: true, status: "pending", review: inserted[0] });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "reviews_unavailable" });
  }
};
