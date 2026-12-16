const { randomUUID } = require("node:crypto");
const { put } = require("@vercel/blob");
const { setSecurityHeaders, rejectMethod, requireAdmin, text, database, audit } = require("../../../admin-products");

const TYPES = {
  "image/jpeg": { ext: "jpg", signature: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", signature: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) },
  "image/webp": { ext: "webp", signature: (b) => b.length > 12 && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP" }
};
const MAX_BYTES = 3 * 1024 * 1024;

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["POST", "PATCH"].includes(req.method)) return rejectMethod(res, ["POST", "PATCH"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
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
    const makePrimary = req.body?.makePrimary !== false;
    const mime = text(req.body?.contentType, 40).toLowerCase();
    const encoded = typeof req.body?.data === "string" ? req.body.data : "";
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
    const blob = await put(pathname, bytes, {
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
      INSERT INTO product_images (product_id, storage_key, public_url, alt_text, sort_order)
      VALUES (${productId}, ${blob.pathname}, ${blob.url}, ${altText}, ${sortOrder})
      RETURNING id, public_url, alt_text, sort_order
    `;
    await audit(sql, admin.id, "product_image_uploaded", productId, { image_id: rows[0].id, content_type: mime, bytes: bytes.length });
    return res.status(201).json({ ok: true, image: rows[0] });
  } catch (error) {
    if (error?.code === "23503") return res.status(404).json({ ok: false, error: "product_not_found" });
    return res.status(503).json({ ok: false, error: "image_upload_unavailable" });
  }
};
