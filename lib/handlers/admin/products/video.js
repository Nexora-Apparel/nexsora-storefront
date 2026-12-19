"use strict";
const { randomUUID } = require("node:crypto");
const { put } = require("@vercel/blob");
const { setSecurityHeaders, rejectMethod, requireAdmin, text, database, audit } = require("../../../admin-products");

const TYPES = {
  "video/mp4": { ext: "mp4", signature: bytes => bytes.length > 12 && bytes.toString("ascii", 4, 8) === "ftyp" },
  "video/webm": { ext: "webm", signature: bytes => bytes.length > 4 && bytes.subarray(0, 4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3])) }
};
const MAX_BYTES = 3 * 1024 * 1024;

module.exports = async (req, res) => {
  let uploadedBlob = null;
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    if (!process.env.BLOB_READ_WRITE_TOKEN && !process.env.BLOB_STORE_ID && !process.env.VERCEL_OIDC_TOKEN) {
      return res.status(503).json({ ok: false, error: "video_storage_not_configured" });
    }
    const productId = text(req.body?.productId, 64);
    const mime = text(req.body?.contentType, 40).toLowerCase();
    const encoded = typeof req.body?.data === "string" ? req.body.data : "";
    if (!/^[0-9a-f-]{36}$/i.test(productId) || !TYPES[mime] || !encoded ||
        encoded.length > Math.ceil(MAX_BYTES * 4 / 3) + 8) {
      return res.status(400).json({ ok: false, error: "invalid_video_upload" });
    }
    const bytes = Buffer.from(encoded, "base64");
    if (!bytes.length || bytes.length > MAX_BYTES || !TYPES[mime].signature(bytes)) {
      return res.status(400).json({ ok: false, error: "invalid_video_file" });
    }
    const sql = database();
    const products = await sql`SELECT id FROM products WHERE id = ${productId} AND publish_status <> 'archived' LIMIT 1`;
    if (!products.length) return res.status(404).json({ ok: false, error: "product_not_found" });
    const pathname = `products/${productId}/demo-${randomUUID()}.${TYPES[mime].ext}`;
    uploadedBlob = await put(pathname, bytes, {
      access: "public", addRandomSuffix: false, contentType: mime,
      ...(process.env.BLOB_READ_WRITE_TOKEN ? { token: process.env.BLOB_READ_WRITE_TOKEN } : {})
    });
    const previous=await sql`SELECT storage_key,public_url FROM product_videos WHERE product_id=${productId} LIMIT 1`;
    if(previous.length && previous[0].public_url!==uploadedBlob.url){
      await sql`
        INSERT INTO product_media_cleanup_jobs (storage_key,public_url,media_type)
        VALUES (${previous[0].storage_key},${previous[0].public_url},'video')
        ON CONFLICT (public_url) DO UPDATE SET status='pending',attempts=0,next_attempt_at=now(),last_error=NULL,updated_at=now()
      `;
    }
    const rows = await sql`
      INSERT INTO product_videos (product_id,storage_key,public_url,content_type)
      VALUES (${productId},${uploadedBlob.pathname},${uploadedBlob.url},${mime})
      ON CONFLICT (product_id) DO UPDATE SET storage_key=EXCLUDED.storage_key,
        public_url=EXCLUDED.public_url,content_type=EXCLUDED.content_type,updated_at=now()
      RETURNING id,public_url,content_type
    `;
    await audit(sql, admin.id, "product_video_uploaded", productId, { video_id: rows[0].id, content_type: mime, bytes: bytes.length });
    return res.status(201).json({ ok: true, video: rows[0] });
  } catch (error) {
    if (uploadedBlob?.url) {
      try {
        const cleanupSql = database();
        await cleanupSql`
          INSERT INTO product_media_cleanup_jobs (storage_key, public_url, media_type)
          VALUES (${uploadedBlob.pathname}, ${uploadedBlob.url}, 'video')
          ON CONFLICT (public_url) DO NOTHING
        `;
      } catch (cleanupError) {
        console.error("[admin-product-video] orphan cleanup enqueue failed", {
          code: String(cleanupError?.code || "").slice(0, 40)
        });
      }
    }
    if (error?.code === "23503") return res.status(404).json({ ok: false, error: "product_not_found" });
    return res.status(503).json({ ok: false, error: "video_upload_unavailable" });
  }
};
