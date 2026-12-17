"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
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
    const payload = JSON.stringify(rows);

    // Keep the same mapping row IDs whenever a supplier variant is re-saved. This
    // preserves CJ freight-quote history, which references product_mapping_id.
    // Omitted mappings are disabled, never deleted.
    const statements = [
      sql`
        UPDATE product_supplier_mappings
        SET mapping_status = 'disabled', updated_at = now()
        WHERE product_id = ${productId}
          AND supplier_code = 'cj'
          AND mapping_status <> 'disabled'
      `,
      sql`
        UPDATE product_supplier_mappings AS existing
        SET supplier_product_id = incoming.supplier_product_id,
            supplier_product_sku = incoming.supplier_product_sku,
            supplier_variant_sku = incoming.supplier_variant_sku,
            store_variant_id = incoming.store_variant_id,
            warehouse_country = incoming.warehouse_country,
            supplier_cost_usd_cents = incoming.supplier_cost_usd_cents,
            mapping_status = 'pending',
            updated_at = now()
        FROM jsonb_to_recordset(${payload}::jsonb) AS incoming(
          supplier_product_id text, supplier_product_sku text,
          supplier_variant_id text, supplier_variant_sku text,
          store_variant_id text, warehouse_country char(2), supplier_cost_usd_cents integer
        )
        WHERE existing.product_id = ${productId}
          AND existing.supplier_code = 'cj'
          AND existing.supplier_variant_id = incoming.supplier_variant_id
      `,
      sql`
        INSERT INTO product_supplier_mappings (
          product_id, supplier_code, supplier_product_id, supplier_product_sku,
          supplier_variant_id, supplier_variant_sku, store_variant_id, warehouse_country,
          supplier_cost_usd_cents, mapping_status
        )
        SELECT ${productId}, 'cj', incoming.supplier_product_id, incoming.supplier_product_sku,
          incoming.supplier_variant_id, incoming.supplier_variant_sku, incoming.store_variant_id,
          incoming.warehouse_country, incoming.supplier_cost_usd_cents, 'pending'
        FROM jsonb_to_recordset(${payload}::jsonb) AS incoming(
          supplier_product_id text, supplier_product_sku text,
          supplier_variant_id text, supplier_variant_sku text,
          store_variant_id text, warehouse_country char(2), supplier_cost_usd_cents integer
        )
        WHERE NOT EXISTS (
          SELECT 1 FROM product_supplier_mappings existing
          WHERE existing.product_id = ${productId}
            AND existing.supplier_code = 'cj'
            AND existing.supplier_variant_id = incoming.supplier_variant_id
        )
      `,
      sql`
        INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
        VALUES (${admin.id}, 'cj_product_variants_mapped', 'product', ${productId},
          ${JSON.stringify({ mapping_count: rows.length, mapping_status: "pending", save_mode: "replace_active_preserve_history" })}::jsonb)
      `
    ];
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
