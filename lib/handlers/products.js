const { setSecurityHeaders, rejectMethod, database } = require("../admin-products");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const sql = database();
    if (req.query?.resource === "policies") {
      const policies = await sql`
        SELECT policy_key, title, body, updated_at
        FROM store_policies
        WHERE is_published = true
        ORDER BY policy_key
      `;
      res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=300");
      return res.status(200).json({ ok: true, policies });
    }
    const rows = await sql`
      SELECT p.id, p.slug, p.name, p.description, p.category,
        p.price_usd_cents, p.compare_at_usd_cents, p.stock_status, p.featured, p.variants,
        image.public_url AS image, image.alt_text AS image_alt,
        COALESCE(gallery.images, '[]'::json) AS images,
        product_video.public_url AS video_url
      FROM products p
      JOIN LATERAL (
        SELECT pi.public_url, pi.alt_text
        FROM product_images pi
        WHERE pi.product_id = p.id
        ORDER BY pi.sort_order ASC, pi.created_at ASC
        LIMIT 1
      ) image ON true
      LEFT JOIN LATERAL (
        SELECT json_agg(
          json_build_object('url', pi.public_url, 'alt', pi.alt_text)
          ORDER BY pi.sort_order ASC, pi.created_at ASC
        ) AS images
        FROM product_images pi
        WHERE pi.product_id = p.id
      ) gallery ON true
      LEFT JOIN product_videos product_video ON product_video.product_id = p.id
      WHERE p.publish_status = 'published'
        AND p.image_rights_verified_at IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM product_images unverified
          WHERE unverified.product_id = p.id AND unverified.rights_verified_at IS NULL
        )
      ORDER BY p.featured DESC, p.published_at DESC NULLS LAST, p.created_at DESC
      LIMIT 100
    `;
    const products = rows.map((row) => {
      const variants = Array.isArray(row.variants) ? row.variants : [];
      const listingStockStatus = variants.length
        ? (variants.some(variant => variant.stockStatus === "in-stock") ? "in-stock" : variants.some(variant => variant.stockStatus === "preorder") ? "preorder" : "out-of-stock")
        : row.stock_status;
      const lowestVariant = variants.length
        ? variants.reduce((lowest, variant) => variant.priceUsdCents < lowest.priceUsdCents ? variant : lowest)
        : null;
      return ({
      id: row.id,
      slug: row.slug,
      name: row.name,
      description: row.description,
      category: row.category,
      priceUsdCents: lowestVariant ? lowestVariant.priceUsdCents : row.price_usd_cents,
      compareAtUsdCents: lowestVariant ? lowestVariant.compareAtUsdCents : row.compare_at_usd_cents,
      variants,
      stockStatus: listingStockStatus,
      featured: row.featured,
      image: row.image,
      imageAlt: row.image_alt,
      images: Array.isArray(row.images) ? row.images : [],
      videoUrl: row.video_url || null,
      active: true
    });});
    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    return res.status(200).json({ ok: true, products });
  } catch (_error) {
    return res.status(503).json({ ok: false, error: "catalogue_unavailable" });
  }
};
