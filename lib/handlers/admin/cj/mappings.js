"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const { validateVariantMappings } = require("../../../cj/mapping-validation");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
    if (!UUID.test(productId)) return res.status(400).json({ ok: false, error: "invalid_product_id" });
    const products = await sql`SELECT id, variants FROM products WHERE id = ${productId} LIMIT 1`;
    if (!products.length) return res.status(404).json({ ok: false, error: "product_not_found" });
    const validated = validateVariantMappings({ storeVariants: products[0].variants, mappings: req.body?.mappings });
    if (!validated.ok) return res.status(400).json({ ok: false, error: validated.error });
    const rows = validated.value;
    const schema = await sql`
      SELECT
        to_regclass('public.product_supplier_mappings_active_supplier_variant_unique') AS supplier_index,
        to_regclass('public.product_supplier_mappings_active_store_variant_unique') AS store_index,
        to_regclass('public.product_supplier_mappings_active_default_variant_unique') AS default_index
    `;
    if (!schema[0]?.supplier_index || !schema[0]?.store_index || !schema[0]?.default_index) {
      return res.status(503).json({ ok: false, error: "cj_mapping_schema_not_applied" });
    }

    // Disable the old active set first, then reconcile each supplier variant in
    // sequence inside one transaction. Sequential activation avoids transient
    // unique-index collisions when two store variants exchange supplier variants.
    // Existing row IDs are retained so CJ freight quotes remain attached.
    const statements = [
      sql`
        UPDATE product_supplier_mappings
        SET mapping_status = 'disabled', updated_at = now()
        WHERE product_id = ${productId}
          AND supplier_code = 'cj'
          AND mapping_status <> 'disabled'
      `
    ];
    for (const mapping of rows) {
      statements.push(sql`
        UPDATE product_supplier_mappings
        SET supplier_product_id = ${mapping.supplier_product_id},
            supplier_product_sku = ${mapping.supplier_product_sku},
            supplier_variant_sku = ${mapping.supplier_variant_sku},
            store_variant_id = ${mapping.store_variant_id},
            warehouse_country = ${mapping.warehouse_country},
            supplier_cost_usd_cents = ${mapping.supplier_cost_usd_cents},
            updated_at = now()
        WHERE product_id = ${productId}
          AND supplier_code = 'cj'
          AND supplier_variant_id = ${mapping.supplier_variant_id}
      `);
      statements.push(sql`
        INSERT INTO product_supplier_mappings (
          product_id, supplier_code, supplier_product_id, supplier_product_sku,
          supplier_variant_id, supplier_variant_sku, store_variant_id, warehouse_country,
          supplier_cost_usd_cents, mapping_status
        )
        SELECT ${productId}, 'cj', ${mapping.supplier_product_id}, ${mapping.supplier_product_sku},
          ${mapping.supplier_variant_id}, ${mapping.supplier_variant_sku}, ${mapping.store_variant_id},
          ${mapping.warehouse_country}, ${mapping.supplier_cost_usd_cents}, 'disabled'
        WHERE NOT EXISTS (
          SELECT 1 FROM product_supplier_mappings existing
          WHERE existing.product_id = ${productId}
            AND existing.supplier_code = 'cj'
            AND existing.supplier_variant_id = ${mapping.supplier_variant_id}
        )
      `);
      statements.push(sql`
        UPDATE product_supplier_mappings
        SET mapping_status = 'pending', updated_at = now()
        WHERE product_id = ${productId}
          AND supplier_code = 'cj'
          AND supplier_variant_id = ${mapping.supplier_variant_id}
      `);
    }
    statements.push(sql`
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      VALUES (${admin.id}, 'cj_product_variants_mapped', 'product', ${productId},
        ${JSON.stringify({ mapping_count: rows.length, mapping_status: "pending", save_mode: "replace_active_preserve_history" })}::jsonb)
    `);
    await sql.transaction(statements);

    const saved = await sql`
      SELECT id, supplier_variant_id, store_variant_id, mapping_status
      FROM product_supplier_mappings
      WHERE product_id = ${productId} AND supplier_code = 'cj'
        AND mapping_status <> 'disabled'
      ORDER BY created_at, supplier_variant_id
    `;
    return res.status(200).json({ ok: true, mappings: saved, mappingStatus: "pending", idempotent: true });
  } catch (error) {
    if (error?.code === "23505") return res.status(409).json({ ok: false, error: "supplier_variant_or_store_variant_already_mapped" });
    if (String(error?.message || "").includes("product_supplier_mappings")) {
      return res.status(503).json({ ok: false, error: "cj_mapping_schema_not_applied" });
    }
    return res.status(503).json({ ok: false, error: "cj_mappings_unavailable" });
  }
};
