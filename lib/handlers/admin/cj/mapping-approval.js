"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DESTINATIONS = new Set(["US","GB","DE","AU","CA","FR","IT","NL","BE"]);

module.exports = async (req, res) => {
  let stage = "request_validation";
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    stage = "admin_authentication";
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    const productId = text(req.body?.productId, 36);
    const mappingId = text(req.body?.mappingId, 36);
    const destination = text(req.body?.destinationCountry, 2).toUpperCase();
    if (!UUID.test(productId) || !UUID.test(mappingId)) return res.status(400).json({ ok: false, error: "invalid_mapping_reference" });
    if (!DESTINATIONS.has(destination)) return res.status(400).json({ ok: false, error: "unsupported_cj_destination" });

    stage = "database_mapping_lookup";
    const sql = database();
    const rows = await sql`
      SELECT id, supplier_variant_id, supplier_cost_usd_cents,
        supplier_cj_stock_quantity, supplier_factory_stock_quantity,
        supplier_inventory_checked_at, mapping_status
      FROM product_supplier_mappings
      WHERE id = ${mappingId}::uuid AND product_id = ${productId}::uuid
        AND supplier_code = 'cj' AND mapping_status = 'pending'
      LIMIT 1
    `;
    if (!rows.length) return res.status(409).json({ ok: false, error: "pending_mapping_not_found" });
    const mapping = rows[0];
    if (mapping.supplier_cost_usd_cents == null) return res.status(409).json({ ok: false, error: "supplier_cost_missing" });
    const inventoryCheckedAt = new Date(mapping.supplier_inventory_checked_at || "").getTime();
    if (!Number.isFinite(inventoryCheckedAt) || inventoryCheckedAt > Date.now() ||
        Date.now() - inventoryCheckedAt > 6 * 3600000) {
      return res.status(409).json({ ok: false, error: "supplier_inventory_refresh_required" });
    }
    const cjWarehouseStock = Number(mapping.supplier_cj_stock_quantity || 0);
    const factoryStock = Number(mapping.supplier_factory_stock_quantity || 0);
    const available = cjWarehouseStock + factoryStock;
    if (available < 1) return res.status(409).json({ ok: false, error: "supplier_reported_stock_unavailable" });

    stage = "destination_freight_lookup";
    const quotes = await sql`
      SELECT id FROM cj_shipping_quotes
      WHERE product_mapping_id = ${mappingId}::uuid
        AND destination_country = ${destination}::text
        AND expires_at > now()
      ORDER BY quoted_at DESC LIMIT 1
    `;
    if (!quotes.length) return res.status(409).json({ ok: false, error: "fresh_destination_freight_quote_required" });

    // Approval and its audit event are one PostgreSQL statement. If the audit
    // insert fails, the mapping update rolls back with it. Recheck all volatile
    // eligibility conditions at write time to close the preflight/write race.
    stage = "approval_and_audit_transaction";
    const approved = await sql`
      WITH updated AS (
        UPDATE product_supplier_mappings
        SET mapping_status = 'verified', updated_at = now()
        WHERE id = ${mappingId}::uuid
          AND product_id = ${productId}::uuid
          AND supplier_code = 'cj'
          AND mapping_status = 'pending'
          AND supplier_cost_usd_cents IS NOT NULL
          AND supplier_inventory_checked_at >= now() - interval '6 hours'
          AND supplier_inventory_checked_at <= now()
          AND (COALESCE(supplier_cj_stock_quantity, 0) + COALESCE(supplier_factory_stock_quantity, 0)) > 0
          AND EXISTS (
            SELECT 1 FROM cj_shipping_quotes
            WHERE product_mapping_id = ${mappingId}::uuid
              AND destination_country = ${destination}::text
              AND expires_at > now()
          )
        RETURNING id, supplier_variant_id, mapping_status, updated_at,
          supplier_cj_stock_quantity, supplier_factory_stock_quantity
      ),
      logged AS (
        INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
        SELECT ${admin.id}::uuid, 'cj_variant_mapping_owner_approved', 'product', ${productId}::uuid,
          jsonb_build_object(
            'mapping_id', updated.id,
            'supplier_variant_id', updated.supplier_variant_id,
            'destination_country', ${destination}::text,
            'freight_quote_id', (
              SELECT id FROM cj_shipping_quotes
              WHERE product_mapping_id = updated.id
                AND destination_country = ${destination}::text
                AND expires_at > now()
              ORDER BY quoted_at DESC LIMIT 1
            ),
            'supplier_reported_quantity',
              COALESCE(updated.supplier_cj_stock_quantity, 0)
              + COALESCE(updated.supplier_factory_stock_quantity, 0),
            'supplier_stock_source',
              CASE
                WHEN COALESCE(updated.supplier_cj_stock_quantity, 0) > 0
                 AND COALESCE(updated.supplier_factory_stock_quantity, 0) > 0 THEN 'cj_warehouse_and_factory'
                WHEN COALESCE(updated.supplier_cj_stock_quantity, 0) > 0 THEN 'cj_warehouse'
                ELSE 'factory'
              END
          )
        FROM updated
        RETURNING entity_id
      )
      SELECT updated.id, updated.supplier_variant_id, updated.mapping_status, updated.updated_at
      FROM updated
      INNER JOIN logged ON logged.entity_id = ${productId}::uuid
    `;
    if (!approved.length) return res.status(409).json({ ok: false, error: "mapping_approval_conflict" });
    return res.status(200).json({ ok: true, mapping: approved[0], destinationCountry: destination });
  } catch (error) {
    const diagnosticCode = String(error?.code || error?.name || "unknown_error").replace(/[^a-z0-9_-]/gi, "").slice(0, 32);
    console.error("[cj-mapping-approval] failed", {
      stage,
      diagnosticCode,
      reason: String(error?.message || "unknown_error").replace(/https?:\/\/\S+/g, "[url]").slice(0, 160)
    });
    return res.status(503).json({
      ok: false,
      error: "cj_mapping_approval_unavailable",
      stage,
      diagnosticCode
    });
  }
};
