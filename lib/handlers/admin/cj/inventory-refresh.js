"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const VID = /^[0-9]{10,30}$/;
const SKU = /^[A-Za-z0-9_-]{3,100}$/;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function inventoryRows(payload, variantId) {
  if (payload?.result !== true || !Array.isArray(payload?.data)) return [];
  return payload.data.filter(row => !variantId || String(row?.vid) === String(variantId));
}

async function fetchInventory(mapping) {
  const variantSku = String(mapping.supplier_variant_sku || "").trim();
  let primaryError = null;

  // Prefer CJ's exact variant-SKU lookup; its response is the per-warehouse
  // inventory for that SKU and matches the CJ catalogue inventory service.
  if (SKU.test(variantSku)) {
    try {
      const payload = await cjRequest("/product/stock/queryBySku?sku=" + encodeURIComponent(variantSku));
      const rows = inventoryRows(payload, null);
      if (rows.length) return { rows, source: "variant_sku" };
      primaryError = new Error("cj_variant_inventory_not_returned");
    } catch (error) {
      primaryError = error;
    }
  }

  if (["cj_api_key_missing", "cj_authentication_failed"].includes(String(primaryError?.message || ""))) {
    throw primaryError;
  }

  // Fall back to the numeric variant ID if the SKU lookup is unavailable.
  if (primaryError) await delay(1200);
  try {
    const payload = await cjRequest("/product/stock/queryByVid?vid=" + encodeURIComponent(mapping.supplier_variant_id));
    const rows = inventoryRows(payload, mapping.supplier_variant_id);
    if (rows.length) return { rows, source: "variant_id" };
  } catch (fallbackError) {
    if (primaryError && !fallbackError.cjCode) fallbackError.cause = primaryError;
    throw fallbackError;
  }
  throw primaryError || new Error("cj_variant_inventory_not_returned");
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    const productId = text(req.body?.productId, 36);
    if (!UUID.test(productId)) return res.status(400).json({ ok: false, error: "invalid_product_id" });

    const sql = database();
    const mappings = await sql`
      SELECT id, supplier_product_id, supplier_variant_id, supplier_variant_sku
      FROM product_supplier_mappings
      WHERE product_id = ${productId} AND supplier_code = 'cj'
      ORDER BY created_at, supplier_variant_id
    `;
    if (!mappings.length) return res.status(404).json({ ok: false, error: "cj_mapping_not_found" });
    if (mappings.length !== 1) return res.status(409).json({ ok: false, error: "inventory_refresh_requires_one_supplier_variant_mapping" });
    const mapping = mappings[0];
    if (!VID.test(String(mapping.supplier_variant_id))) {
      return res.status(409).json({ ok: false, error: "invalid_cj_variant_id" });
    }

    const result = await fetchInventory(mapping);
    const rows = result.rows;
    const cjQuantity = rows.reduce((sum, row) => sum + Math.max(0, Number(row?.cjInventoryNum) || 0), 0);
    const factoryQuantity = rows.reduce((sum, row) => sum + Math.max(0, Number(row?.factoryInventoryNum) || 0), 0);
    const totalQuantity = rows.reduce((sum, row) => {
      const total = Number(row?.totalInventoryNum);
      return sum + Math.max(0, Number.isFinite(total) ? total : (Number(row?.cjInventoryNum) || 0) + (Number(row?.factoryInventoryNum) || 0));
    }, 0);
    const warehouseNames = [...new Set(rows.map(row => String(row?.areaEn || "").trim()).filter(Boolean))];
    const countries = [...new Set(rows.map(row => String(row?.countryCode || "").trim().toUpperCase()).filter(v => /^[A-Z]{2}$/.test(v)))];
    const country = countries.length === 1 ? countries[0] : null;
    const warehouseName = warehouseNames.join(", ").slice(0, 200) || null;

    const updated = await sql`
      UPDATE product_supplier_mappings
      SET supplier_stock_quantity = ${totalQuantity},
          supplier_cj_stock_quantity = ${cjQuantity},
          supplier_factory_stock_quantity = ${factoryQuantity},
          supplier_inventory_country = ${country},
          supplier_inventory_warehouse_name = ${warehouseName},
          supplier_stock_checked_at = now(),
          supplier_inventory_checked_at = now(),
          mapping_status = CASE WHEN mapping_status = 'disabled' THEN 'disabled' ELSE 'pending' END,
          updated_at = now()
      WHERE id = ${mapping.id}
      RETURNING id, supplier_variant_id, supplier_stock_quantity,
        supplier_cj_stock_quantity, supplier_factory_stock_quantity,
        supplier_inventory_country, supplier_inventory_warehouse_name,
        supplier_inventory_checked_at, mapping_status
    `;
    await audit(sql, admin.id, "cj_inventory_refreshed", productId, {
      mapping_id: mapping.id,
      supplier_variant_id: mapping.supplier_variant_id,
      inventory_source: result.source,
      cj_warehouse_quantity: cjQuantity,
      factory_quantity: factoryQuantity,
      dispatchable: cjQuantity > 0
    });

    return res.status(200).json({
      ok: true,
      inventory: updated[0],
      dispatchable: cjQuantity > 0,
      verification: cjQuantity > 0 ? "warehouse_stock_available_pending_review" : "factory_stock_only_not_dispatchable"
    });
  } catch (error) {
    const reason = String(error?.message || "");
    const safeReason = [
      "cj_api_key_missing", "cj_authentication_failed", "cj_api_request_failed",
      "cj_inventory_response_invalid", "cj_variant_inventory_not_returned"
    ].includes(reason) ? reason
      : ["42703", "42P01"].includes(String(error?.code || "")) ? "cj_inventory_schema_not_applied"
      : "cj_inventory_unavailable";
    return res.status(502).json({ ok: false, error: safeReason });
  }
};
