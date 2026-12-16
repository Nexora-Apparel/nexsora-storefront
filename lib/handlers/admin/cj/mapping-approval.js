"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{3}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DESTINATIONS = new Set(["US","GB","DE","AU","CA","FR","IT","NL","BE"]);

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    const productId = text(req.body?.productId, 36);
    const mappingId = text(req.body?.mappingId, 36);
    const destination = text(req.body?.destinationCountry, 2).toUpperCase();
    if (!UUID.test(productId) || !UUID.test(mappingId)) return res.status(400).json({ ok: false, error: "invalid_mapping_reference" });
    if (!DESTINATIONS.has(destination)) return res.status(400).json({ ok: false, error: "unsupported_cj_destination" });

    const sql = database();
    const rows = await sql`
      SELECT id, supplier_variant_id, supplier_cost_usd_cents,
        supplier_cj_stock_quantity, supplier_factory_stock_quantity,
        supplier_inventory_checked_at, mapping_status
      FROM product_supplier_mappings
      WHERE id = ${mappingId} AND product_id = ${productId}
        AND supplier_code = 'cj' AND mapping_status = 'pending'
      LIMIT 1
    `;
    if (!rows.length) return res.status(409).json({ ok: false, error: "pending_mapping_not_found" });
    const mapping = rows[0];
    if (mapping.supplier_cost_usd_cents == null) return res.status(409).json({ ok: false, error: "supplier_cost_missing" });
    if (!mapping.supplier_inventory_checked_at ||
        Date.now() - new Date(mapping.supplier_inventory_checked_at).getTime() > 6 * 3600000) {
      return res.status(409).json({ ok: false, error: "supplier_inventory_refresh_required" });
    }
    const available = Number(mapping.supplier_cj_stock_quantity || 0) + Number(mapping.supplier_factory_stock_quantity || 0);
    if (available < 1) return res.status(409).json({ ok: false, error: "supplier_reported_stock_unavailable" });
    const quotes = await sql`
      SELECT id FROM cj_shipping_quotes
      WHERE product_mapping_id = ${mappingId}
        AND destination_country = ${destination}
        AND expires_at > now()
      ORDER BY quoted_at DESC LIMIT 1
    `;
    if (!quotes.length) return res.status(409).json({ ok: false, error: "fresh_destination_freight_quote_required" });

    const updated = await sql`
      UPDATE product_supplier_mappings
      SET mapping_status = 'verified', updated_at = now()
      WHERE id = ${mappingId} AND product_id = ${productId} AND mapping_status = 'pending'
      RETURNING id, supplier_variant_id, mapping_status, updated_at
    `;
    if (!updated.length) return res.status(409).json({ ok: false, error: "mapping_approval_conflict" });
    await audit(sql, admin.id, "cj_variant_mapping_owner_approved", productId, {
      mapping_id: mappingId,
      supplier_variant_id: mapping.supplier_variant_id,
      destination_country: destination,
      freight_quote_id: quotes[0].id,
      supplier_reported_quantity: available
    });
    return res.status(200).json({ ok: true, mapping: updated[0], destinationCountry: destination });
  } catch {
    return res.status(503).json({ ok: false, error: "cj_mapping_approval_unavailable" });
  }
};
