const { setSecurityHeaders, rejectMethod, requireAdmin, validProduct, audit, text, database } = require("../../../admin-products");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "POST"].includes(req.method)) return rejectMethod(res, ["GET", "POST"]);
  try {
    const admin = await requireAdmin(req, res, req.method === "POST");
    if (!admin) return;
    const sql = database();
    if (req.method === "GET") {
      const search = text(req.query?.q, 100);
      const category = text(req.query?.category, 40);
      const status = text(req.query?.status, 30);
      const rows = await sql`
        SELECT p.id, p.slug, p.name, p.description, p.category, p.price_usd_cents,
          p.compare_at_usd_cents, p.stock_status, p.publish_status, p.featured,
          p.supplier_reference, p.supplier_cost_usd_cents, p.supplier_stock_quantity, p.supplier_stock_checked_at, p.dsers_sku, p.supplier_verified_at, p.shipping_verified_at, p.image_rights_verified_at,
          p.created_at, p.updated_at, p.variants,
          (SELECT pi.public_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.created_at LIMIT 1) AS image_url,
          (SELECT pi.alt_text FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order,pi.created_at LIMIT 1) AS image_alt,
          COALESCE((SELECT json_agg(json_build_object('id',pi.id,'url',pi.public_url,'alt',pi.alt_text,'sortOrder',pi.sort_order) ORDER BY pi.sort_order,pi.created_at) FROM product_images pi WHERE pi.product_id=p.id),'[]'::json) AS images,
          (SELECT pv.public_url FROM product_videos pv WHERE pv.product_id=p.id LIMIT 1) AS video_url
        FROM products p
        WHERE (${search} = '' OR p.name ILIKE ${'%' + search + '%'} OR p.slug ILIKE ${'%' + search + '%'})
          AND (${category} = '' OR p.category::text = ${category})
          AND (${status} = '' OR p.publish_status::text = ${status})
        ORDER BY p.updated_at DESC LIMIT 200
      `;
      return res.status(200).json({ ok: true, products: rows });
    }
    const product = validProduct(req.body || {});
    if (product?.publishStatus === "published") return res.status(400).json({ ok: false, error: "product_image_required" });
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
      INSERT INTO products (slug,name,description,category,price_usd_cents,compare_at_usd_cents,
        stock_status,publish_status,featured,supplier_reference,supplier_cost_usd_cents,supplier_stock_quantity,supplier_stock_checked_at,published_at,variants)
      VALUES (${product.slug},${product.name},${product.description},${product.category}::product_category,
        ${product.price},${product.compareAt},${product.stockStatus}::product_stock_status,
        ${product.publishStatus}::product_publish_status,${product.featured},${supplierRef},
        ${supplierCost === null ? null : Math.round(supplierCost * 100)},${supplierStock},${supplierStock === null ? null : new Date().toISOString()},
        ${product.publishStatus === "published" ? new Date().toISOString() : null},${JSON.stringify(product.variants)}::jsonb)
      RETURNING id,slug,name,description,category,price_usd_cents,compare_at_usd_cents,stock_status,publish_status,featured,variants,created_at,updated_at
    `;
    await audit(sql, admin.id, "product_created", rows[0].id, { publish_status: product.publishStatus });
    return res.status(201).json({ ok: true, product: rows[0] });
  } catch (error) {
    if (error?.code === "23505") return res.status(409).json({ ok: false, error: "product_slug_exists" });
    return res.status(503).json({ ok: false, error: "products_unavailable" });
  }
};
