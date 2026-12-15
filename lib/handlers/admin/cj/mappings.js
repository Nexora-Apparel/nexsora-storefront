"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COUNTRY = /^[A-Z]{2}$/;

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (!["GET", "POST"].includes(req.method)) return rejectMethod(res, ["GET", "POST"]);
  try {
    const admin = await requireAdmin(req, res, req.method === "POST");
    if (!admin) return;
    const sql = database();

    if (req.method === "GET") {
      const productId = text(req.query?.productId, 36);
      if (!UUID.test(productId)) return res.status(400).json({ ok: false, error: "invalid_product_id" });
      const rows = await sql`
        SELECT id, product_id, supplier_code, supplier_product_id, supplier_product_sku,
          supplier_variant_id, supplier_variant_sku, store_variant_id, warehouse_country,
          logistics_name, supplier_cost_usd_cents, supplier_stock_quantity,
          supplier_stock_checked_at, supplier_cj_stock_quantity, supplier_factory_stock_quantity,
          supplier_inventory_country, supplier_inventory_warehouse_name, supplier_inventory_checked_at,
          shipping_cost_usd_cents, estimated_delivery_min_days,
          estimated_delivery_max_days, mapping_status, created_at, updated_at
        FROM product_supplier_mappings
        WHERE product_id = ${productId}
        ORDER BY created_at, supplier_variant_id
      `;
      return res.status(200).json({ ok: true, mappings: rows });
    }

    const productId = text(req.body?.productId, 36);
    const mappings = req.body?.mappings;
    if (!UUID.test(productId) || !Array.isArray(mappings) || mappings.length < 1 || mappings.length > 100) {
      return res.status(400).json({ ok: false, error: "invalid_mapping_payload" });
    }

    const products = await sql`SELECT id, variants FROM products WHERE id = ${productId} LIMIT 1`;
    if (!products.length) return res.status(404).json({ ok: false, error: "product_not_found" });
    const storeVariants = Array.isArray(products[0].variants) ? products[0].variants : [];
    const expectedIds = storeVariants.map(v => String(v?.id || "")).filter(Boolean);
    const seenStoreIds = new Set();
    const seenSupplierIds = new Set();
    const rows = [];

    for (const item of mappings) {
      const cjProductId = text(item?.cjProductId, 100);
      const cjProductSku = text(item?.cjProductSku, 100) || null;
      const cjVariantId = text(item?.cjVariantId, 100);
      const cjVariantSku = text(item?.cjVariantSku, 100) || null;
      const storeVariantId = text(item?.storeVariantId, 36) || null;
      const country = text(item?.warehouseCountry, 2).toUpperCase() || null;
      if (!cjProductId || !cjVariantId || (country && !COUNTRY.test(country))) {
        return res.status(400).json({ ok: false, error: "invalid_supplier_variant_mapping" });
      }
      if (seenSupplierIds.has(cjVariantId)) return res.status(400).json({ ok: false, error: "duplicate_cj_variant" });
      seenSupplierIds.add(cjVariantId);

      if (expectedIds.length) {
        if (!storeVariantId || !expectedIds.includes(storeVariantId) || seenStoreIds.has(storeVariantId)) {
          return res.status(400).json({ ok: false, error: "store_variant_mapping_invalid" });
        }
        seenStoreIds.add(storeVariantId);
      } else if (storeVariantId) {
        return res.status(400).json({ ok: false, error: "product_has_no_variants" });
      }

      rows.push({
        supplier_product_id: cjProductId,
        supplier_product_sku: cjProductSku,
        supplier_variant_id: cjVariantId,
        supplier_variant_sku: cjVariantSku,
        store_variant_id: storeVariantId,
        warehouse_country: country
      });
    }

    if (expectedIds.length && (seenStoreIds.size !== expectedIds.length || mappings.length !== expectedIds.length)) {
      return res.status(400).json({ ok: false, error: "every_store_variant_must_be_mapped_once" });
    }
    if (!expectedIds.length && mappings.length !== 1) {
      return res.status(400).json({ ok: false, error: "single_default_variant_mapping_required" });
    }

    const inserted = await sql`
      INSERT INTO product_supplier_mappings (
        product_id, supplier_code, supplier_product_id, supplier_product_sku,
        supplier_variant_id, supplier_variant_sku, store_variant_id, warehouse_country,
        mapping_status
      )
      SELECT ${productId}, 'cj', x.supplier_product_id, x.supplier_product_sku,
        x.supplier_variant_id, x.supplier_variant_sku, x.store_variant_id,
        x.warehouse_country, 'pending'
      FROM jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) AS x(
        supplier_product_id text, supplier_product_sku text,
        supplier_variant_id text, supplier_variant_sku text,
        store_variant_id text, warehouse_country char(2)
      )
      RETURNING id, supplier_variant_id, store_variant_id, mapping_status
    `;
    await audit(sql, admin.id, "cj_product_variants_mapped", productId, {
      mapping_count: inserted.length,
      mapping_status: "pending"
    });
    return res.status(201).json({ ok: true, mappings: inserted, mappingStatus: "pending" });
  } catch (error) {
    if (error?.code === "23505") return res.status(409).json({ ok: false, error: "supplier_variant_already_mapped" });
    if (String(error?.message || "").includes("product_supplier_mappings")) {
      return res.status(503).json({ ok: false, error: "cj_mapping_schema_not_applied" });
    }
    return res.status(503).json({ ok: false, error: "cj_mappings_unavailable" });
  }
};
