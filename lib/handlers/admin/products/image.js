const { randomUUID } = require("node:crypto");
const { put, del } = require("@vercel/blob");
const { setSecurityHeaders, rejectMethod, requireAdmin, text, database, audit } = require("../../../admin-products");

const TYPES = {
  "image/jpeg": { ext: "jpg", signature: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", signature: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) },
  "image/webp": { ext: "webp", signature: (b) => b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" }
};
const MAX_BYTES = 3 * 1024 * 1024;

module.exports = async (req, res) => {
  let uploadedBlob = null;
  setSecurityHeaders(res);
  if (!["POST", "PATCH", "DELETE"].includes(req.method)) return rejectMethod(res, ["POST", "PATCH", "DELETE"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    if (req.method === "DELETE") {
      const productId = text(req.query?.productId, 64);
      const imageId = text(req.query?.imageId, 64);
      if (!/^[0-9a-f-]{36}$/i.test(productId) || !/^[0-9a-f-]{36}$/i.test(imageId)) {
        return res.status(400).json({ ok: false, error: "invalid_image_delete" });
      }
      const sql = database();
      const selected = await sql`
        SELECT pi.id, pi.storage_key, pi.public_url, p.publish_status,
          (SELECT COUNT(*)::integer FROM product_images all_images WHERE all_images.product_id=p.id) AS image_count
        FROM product_images pi
        JOIN products p ON p.id=pi.product_id
        WHERE pi.id=${imageId} AND pi.product_id=${productId}
        LIMIT 1
      `;
      if (!selected.length) return res.status(404).json({ ok: false, error: "product_image_not_found" });
      if (selected[0].publish_status === "published" && Number(selected[0].image_count) <= 1) {
        return res.status(409).json({ ok: false, error: "published_product_requires_image" });
      }
      await sql`
        INSERT INTO product_media_cleanup_jobs (storage_key,public_url,media_type)
        VALUES (${selected[0].storage_key},${selected[0].public_url},'image')
        ON CONFLICT (public_url) DO UPDATE SET status='pending',attempts=0,next_attempt_at=now(),last_error=NULL,updated_at=now()
      `;
      const removed = await sql`
        DELETE FROM product_images WHERE id=${imageId} AND product_id=${productId}
        RETURNING id, public_url
      `;
      if (!removed.length) return res.status(404).json({ ok: false, error: "product_image_not_found" });
      await sql`
        WITH ordered AS (
          SELECT id, ROW_NUMBER() OVER (ORDER BY sort_order, created_at, id) - 1 AS next_order
          FROM product_images WHERE product_id=${productId}
        )
        UPDATE product_images pi SET sort_order=ordered.next_order
        FROM ordered WHERE pi.id=ordered.id
      `;
      await audit(sql, admin.id, "product_image_deleted", productId, { image_id: imageId });
      return res.status(200).json({ ok: true, deletedImageId: imageId, cleanupQueued: true });
    }
    if (req.method === "PATCH") {
      const productId = text(req.body?.productId, 64);
      const imageId = text(req.body?.imageId, 64);
      if (!/^[0-9a-f-]{36}$/i.test(productId) || !/^[0-9a-f-]{36}$/i.test(imageId)) {
        return res.status(400).json({ ok: false, error: "invalid_primary_image" });
      }
      const sql = database();
      const selected = await sql`SELECT id FROM product_images WHERE id=${imageId} AND product_id=${productId} LIMIT 1`;
      if (!selected.length) return res.status(404).json({ ok: false, error: "product_image_not_found" });
      await sql`UPDATE product_images SET sort_order=CASE WHEN id=${imageId} THEN 0 ELSE sort_order+1 END WHERE product_id=${productId}`;
      await audit(sql, admin.id, "product_primary_image_changed", productId, { image_id: imageId });
      return res.status(200).json({ ok: true });
    }
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID && !process.env.VERCEL_OIDC_TOKEN) {
      return res.status(503).json({ ok: false, error: "image_storage_not_configured" });
    }
    const productId = text(req.body?.productId, 64);
    const altText = text(req.body?.altText, 240);
    const imageRightsConfirmed = req.body?.imageRightsConfirmed === true;
    const makePrimary = req.body?.makePrimary !== false;
    const mime = text(req.body?.contentType, 40).toLowerCase();
    const encoded = typeof req.body?.data === "string" ? req.body.data : "";
    if (!imageRightsConfirmed) return res.status(400).json({ ok: false, error: "image_rights_confirmation_required" });
    if (!/^[0-9a-f-]{36}$/i.test(productId) || altText.length < 5 ||
        !TYPES[mime] || !encoded || encoded.length > Math.ceil(MAX_BYTES * 4 / 3) + 8) {
      return res.status(400).json({ ok: false, error: "invalid_image_upload" });
    }
    const bytes = Buffer.from(encoded, "base64");
    if (!bytes.length || bytes.length > MAX_BYTES || !TYPES[mime].signature(bytes)) {
      return res.status(400).json({ ok: false, error: "invalid_image_file" });
    }
    const sql = database();
    const products = await sql`SELECT id FROM products WHERE id = ${productId} AND publish_status <> 'archived' LIMIT 1`;
    if (!products.length) return res.status(404).json({ ok: false, error: "product_not_found" });

    const pathname = `products/${productId}/${randomUUID()}.${TYPES[mime].ext}`;
    uploadedBlob = await put(pathname, bytes, {
      access: "public",
      addRandomSuffix: false,
      contentType: mime,
      ...(process.env.BLOB_READ_WRITE_TOKEN ? { token: process.env.BLOB_READ_WRITE_TOKEN } : {})
    });
    let sortOrder = 0;
    if (makePrimary) {
      await sql`
        UPDATE product_images SET sort_order = sort_order + 1
        WHERE product_id = ${productId}
      `;
    } else {
      const positions = await sql`
        SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order
        FROM product_images WHERE product_id = ${productId}
      `;
      sortOrder = Number(positions[0]?.next_order ?? 0);
    }
    const rows = await sql`
      INSERT INTO product_images (product_id, storage_key, public_url, alt_text, sort_order, rights_source, rights_verified_at)
      VALUES (${productId}, ${uploadedBlob.pathname}, ${uploadedBlob.url}, ${altText}, ${sortOrder}, 'owner-attested-upload', now())
      RETURNING id, public_url, alt_text, sort_order
    `;
    await sql`
      UPDATE products SET image_rights_verified_at = CASE
        WHEN NOT EXISTS (
          SELECT 1 FROM product_images
          WHERE product_id = ${productId} AND rights_verified_at IS NULL
        ) THEN now() ELSE NULL END
      WHERE id = ${productId}
    `;
    await audit(sql, admin.id, "product_image_uploaded", productId, { image_id: rows[0].id, content_type: mime, bytes: bytes.length, rights_source: "owner-attested-upload" });
    return res.status(201).json({ ok: true, image: rows[0] });
  } catch (error) {
    if (uploadedBlob?.url) {
      try {
        const cleanupSql = database();
        await cleanupSql`
          INSERT INTO product_media_cleanup_jobs (storage_key, public_url, media_type)
          VALUES (${uploadedBlob.pathname}, ${uploadedBlob.url}, 'image')
          ON CONFLICT (public_url) DO NOTHING
        `;
      } catch (cleanupError) {
        console.error("[admin-product-image] orphan cleanup enqueue failed", {
          code: String(cleanupError?.code || "").slice(0, 40)
        });
      }
    }
    if (error?.code === "23503") return res.status(404).json({ ok: false, error: "product_not_found" });
    return res.status(503).json({ ok: false, error: "image_upload_unavailable" });
  }
};
