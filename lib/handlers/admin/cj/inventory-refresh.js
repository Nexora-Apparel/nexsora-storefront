"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");
const { summarizeInventory, fetchVariantInventory } = require("../../../cj/inventory");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VID = /^[0-9]{10,30}$/;
const SKU = /^[A-Za-z0-9_-]{3,100}$/;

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
    if (mappingId && !UUID.test(mappingId)) return res.status(400).json({ ok: false, error: "invalid_mapping_id" });
    if (!UUID.test(productId)) return res.status(400).json({ ok: false, error: "invalid_product_id" });

    stage = "database_mapping_lookup";
    const sql = database();
    const mappings = await sql`
      SELECT id, supplier_product_id, supplier_variant_id, supplier_variant_sku
      FROM product_supplier_mappings
      WHERE product_id = ${productId} AND supplier_code = 'cj'
        AND (${mappingId || null}::uuid IS NULL OR id = ${mappingId || null}::uuid)
        AND mapping_status <> 'disabled'
      ORDER BY created_at, supplier_variant_id
    `;
    if (!mappings.length) return res.status(404).json({ ok: false, error: "cj_mapping_not_found" });
    if (!mappingId && mappings.length > 1) return res.status(409).json({ ok: false, error: "mapping_id_required" });
    const mapping = mappings[0];
    if (!VID.test(String(mapping.supplier_variant_id))) {
      return res.status(409).json({ ok: false, error: "invalid_cj_variant_id" });
    }

    stage = "cj_inventory_lookup";
    const result = await fetchVariantInventory(mapping, { request: cjRequest });
    const inventory = summarizeInventory(result.rows);

    stage = "database_inventory_update";
    const updated = await sql`
      UPDATE product_supplier_mappings
      SET supplier_stock_quantity = ${inventory.totalQuantity},
          supplier_cj_stock_quantity = ${inventory.cjQuantity},
          supplier_factory_stock_quantity = ${inventory.factoryQuantity},
          supplier_inventory_country = ${inventory.country},
          supplier_inventory_warehouse_name = ${inventory.warehouseName},
          supplier_stock_checked_at = now(),
          supplier_inventory_checked_at = now(),
          updated_at = now()
      WHERE id = ${mapping.id} AND product_id = ${productId} AND mapping_status <> 'disabled'
    if (!updated.length) return res.status(409).json({ ok: false, error: "cj_mapping_disabled_or_changed" });
      RETURNING id, supplier_variant_id, supplier_stock_quantity,
        supplier_cj_stock_quantity, supplier_factory_stock_quantity,
        supplier_inventory_country, supplier_inventory_warehouse_name,
        supplier_inventory_checked_at, mapping_status
    `;
    stage = "audit_write";
    await audit(sql, admin.id, "cj_inventory_refreshed", productId, {
      mapping_id: mapping.id,
      supplier_variant_id: mapping.supplier_variant_id,
      inventory_source: result.source,
      cj_warehouse_quantity: inventory.cjQuantity,
      factory_quantity: inventory.factoryQuantity,
      dispatchable: inventory.dispatchable
    });

    return res.status(200).json({
      ok: true,
      inventory: updated[0],
      dispatchable: inventory.dispatchable,
      verification: inventory.cjQuantity > 0 ? "warehouse_stock_available_pending_review" : inventory.factoryQuantity > 0 ? "factory_sourcing_available_pending_review" : "no_inventory_available",
      fulfillmentMode: inventory.fulfillmentMode
    });
  } catch (error) {
    console.error("[cj-inventory-refresh] failed", {
      stage,
      name: String(error?.name || "Error").slice(0, 80),
      code: String(error?.code || "").slice(0, 40),
      reason: String(error?.message || "unknown_error").replace(/https?:\/\/\S+/g, "[url]").slice(0, 120)
    });
    const reason = String(error?.message || "");
    const safeReason = [
      "cj_api_key_missing", "cj_authentication_failed", "cj_api_request_failed",
      "cj_inventory_response_invalid", "cj_variant_inventory_not_returned",
      "cj_invalid_json_response", "cj_fetch_unavailable", "cj_inventory_request_unavailable"
    ].includes(reason) ? reason
      : ["42703", "42P01"].includes(String(error?.code || "")) ? "cj_inventory_schema_not_applied"
      : "cj_inventory_unavailable";
    return res.status(502).json({ ok: false, error: safeReason, stage });
  }
};
