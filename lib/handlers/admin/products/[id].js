const { setSecurityHeaders, rejectMethod, requireAdmin, validProduct, audit, text, database } = require("../../../admin-products");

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
    const product = validProduct(req.body || {});
    const imageRightsConfirmed = req.body?.imageRightsConfirmed === true;
    if (product?.publishStatus === "published") {
      const images = await sql`SELECT id FROM product_images WHERE product_id = ${id} LIMIT 1`;
      if (!images.length) return res.status(400).json({ ok: false, error: "product_image_required" });
      const current = await sql`SELECT image_rights_verified_at FROM products WHERE id = ${id} LIMIT 1`;
      if (!imageRightsConfirmed && !current[0]?.image_rights_verified_at) {
        return res.status(400).json({ ok: false, error: "image_rights_confirmation_required" });
      }
    }
    if (imageRightsConfirmed) {
      const images = await sql`SELECT id FROM product_images WHERE product_id = ${id} LIMIT 1`;
      if (!images.length) return res.status(400).json({ ok: false, error: "product_image_required" });
      await sql`UPDATE product_images SET rights_source = 'owner-attested', rights_verified_at = now() WHERE product_id = ${id}`;
    }
    if (!product || !product.slug) return res.status(400).json({ ok: false, error: "invalid_product" });
    const supplierRef = text(req.body?.supplierReference, 180) || null;
    const supplierStockRaw = req.body?.supplierStockQuantity;
    const supplierStock = supplierStockRaw === "" || supplierStockRaw == null ? null : Number(supplierStockRaw);
    if (supplierStock !== null && (!Number.isSafeInteger(supplierStock) || supplierStock < 0 || supplierStock > 2147483647)) {
      return res.status(400).json({ ok: false, error: "invalid_supplier_stock_quantity" });
    }
    const supplierCost = req.body?.supplierCost === "" || req.body?.supplierCost == null ? null : Number(req.body.supplierCost);
    if (supplierCost !== null && (!Number.isFinite(supplierCost) || supplierCost < 0 || supplierCost > 99999)) {
      return res.status(400).json({ ok: false, error: "invalid_supplier_cost" });
    }
    const rows = await sql`
      UPDATE products SET slug=${product.slug},name=${product.name},description=${product.description},
        category=${product.category}::product_category,price_usd_cents=${product.price},
        compare_at_usd_cents=${product.compareAt},stock_status=${product.stockStatus}::product_stock_status,
        publish_status=${product.publishStatus}::product_publish_status,featured=${product.featured},variants=${JSON.stringify(product.variants)}::jsonb,
        image_rights_verified_at=CASE WHEN ${imageRightsConfirmed} THEN now() ELSE image_rights_verified_at END,
        supplier_reference=${supplierRef},
        supplier_cost_usd_cents=${supplierCost === null ? null : Math.round(supplierCost * 100)},
        supplier_stock_quantity=${supplierStock},
        supplier_stock_checked_at=CASE WHEN ${supplierStock}::integer IS NULL THEN NULL ELSE now() END,
        published_at=CASE WHEN ${product.publishStatus}='published' THEN COALESCE(published_at,now()) ELSE NULL END,
        updated_at=now()
      WHERE id=${id}
      RETURNING id,slug,name,description,category,price_usd_cents,compare_at_usd_cents,stock_status,publish_status,featured,variants,created_at,updated_at
    `;
    if (!rows.length) return res.status(404).json({ ok: false, error: "product_not_found" });
    await audit(sql, admin.id, "product_updated", id, { publish_status: product.publishStatus });
    return res.status(200).json({ ok: true, product: rows[0] });
  } catch (error) {
    if (error?.code === "23505") return res.status(409).json({ ok: false, error: "product_slug_exists" });
    if (error?.code === "23514") return res.status(400).json({ ok: false, error: "publication_requirements_not_met" });
    console.error("[admin-products-update] Failed to update product", {
      productId: text(req.query?.id, 64),
      method: req.method,
      code: error?.code || null,
      message: error?.message || String(error)
    });
    return res.status(500).json({ ok: false, error: "product_update_failed" });
  }
};
