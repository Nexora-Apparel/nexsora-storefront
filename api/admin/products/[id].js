const { setSecurityHeaders, rejectMethod, requireAdmin, validProduct, audit, text, database } = require("../../../lib/admin-products");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["PATCH", "DELETE"].includes(req.method)) return rejectMethod(res, ["PATCH", "DELETE"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    const id = text(req.query?.id, 64);
    if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ ok: false, error: "invalid_product_id" });
    const sql = database();
    if (req.method === "DELETE") {
      const rows = await sql`UPDATE products SET publish_status='archived', updated_at=now() WHERE id=${id} RETURNING id`;
      if (!rows.length) return res.status(404).json({ ok: false, error: "product_not_found" });
      await audit(sql, admin.id, "product_archived", id);
      return res.status(200).json({ ok: true });
    }
    const product = validProduct(req.body || {});\n    if (product?.publishStatus === "published") {\n      const images = await sql`SELECT id FROM product_images WHERE product_id = ${id} LIMIT 1`;\n      if (!images.length) return res.status(400).json({ ok: false, error: "product_image_required" });\n    }
    if (!product || !product.slug) return res.status(400).json({ ok: false, error: "invalid_product" });
    const supplierRef = text(req.body?.supplierReference, 180) || null;
    const supplierCost = req.body?.supplierCost === "" || req.body?.supplierCost == null ? null : Number(req.body.supplierCost);
    if (supplierCost !== null && (!Number.isFinite(supplierCost) || supplierCost < 0 || supplierCost > 99999)) {
      return res.status(400).json({ ok: false, error: "invalid_supplier_cost" });
    }
    const rows = await sql`
      UPDATE products SET slug=${product.slug},name=${product.name},description=${product.description},
        category=${product.category}::product_category,price_usd_cents=${product.price},
        compare_at_usd_cents=${product.compareAt},stock_status=${product.stockStatus}::product_stock_status,
        publish_status=${product.publishStatus}::product_publish_status,featured=${product.featured},
        supplier_reference=${supplierRef},
        supplier_cost_usd_cents=${supplierCost === null ? null : Math.round(supplierCost * 100)},
        supplier_verified_at=CASE WHEN ${product.flags.supplier} THEN COALESCE(supplier_verified_at,now()) ELSE NULL END,
        shipping_verified_at=CASE WHEN ${product.flags.shipping} THEN COALESCE(shipping_verified_at,now()) ELSE NULL END,
        image_rights_verified_at=CASE WHEN ${product.flags.image} THEN COALESCE(image_rights_verified_at,now()) ELSE NULL END,
        published_at=CASE WHEN ${product.publishStatus}='published' THEN COALESCE(published_at,now()) ELSE NULL END,
        updated_at=now()
      WHERE id=${id}
      RETURNING id,slug,name,description,category,price_usd_cents,compare_at_usd_cents,stock_status,publish_status,featured,created_at,updated_at
    `;
    if (!rows.length) return res.status(404).json({ ok: false, error: "product_not_found" });
    await audit(sql, admin.id, "product_updated", id, { publish_status: product.publishStatus });
    return res.status(200).json({ ok: true, product: rows[0] });
  } catch (error) {
    if (error?.code === "23505") return res.status(409).json({ ok: false, error: "product_slug_exists" });
    if (error?.code === "23514") return res.status(400).json({ ok: false, error: "publication_requirements_not_met" });
    return res.status(503).json({ ok: false, error: "products_unavailable" });
  }
};
