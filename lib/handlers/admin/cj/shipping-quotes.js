"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const COUNTRY = /^[A-Z]{2}$/;

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;

    const productId = text(req.query?.productId, 36);
    const mappingId = text(req.query?.mappingId, 36);
    if (mappingId && !UUID.test(mappingId)) return res.status(400).json({ ok: false, error: "invalid_mapping_id" });
    const destination = text(req.query?.destinationCountry, 2).toUpperCase();
    if (!UUID.test(productId)) return res.status(400).json({ ok: false, error: "invalid_product_id" });
    if (destination && !COUNTRY.test(destination)) {
      return res.status(400).json({ ok: false, error: "invalid_destination_country" });
    }

    const sql = database();
    const rows = await sql`
      SELECT q.id, q.product_mapping_id, q.origin_country, q.destination_country,
        q.logistics_name, q.shipping_cost_usd_cents, q.estimated_delivery_min_days,
        q.estimated_delivery_max_days, q.shipment_weight_grams, q.product_properties,
        q.quote_roles, q.quoted_at, q.expires_at,
        (q.expires_at IS NOT NULL AND q.expires_at <= now()) AS is_expired,
        m.mapping_status, m.supplier_variant_id, m.store_variant_id, m.supplier_cost_usd_cents
      FROM cj_shipping_quotes q
      JOIN product_supplier_mappings m ON m.id = q.product_mapping_id
      WHERE m.product_id = ${productId}
        AND (${mappingId || null}::uuid IS NULL OR m.id = ${mappingId || null}::uuid)
        AND (${destination || null}::char(2) IS NULL OR q.destination_country = ${destination || null})
        AND q.quoted_at = (
          SELECT MAX(q2.quoted_at)
          FROM cj_shipping_quotes q2
          WHERE q2.product_mapping_id = q.product_mapping_id
            AND q2.destination_country = q.destination_country
        )
      ORDER BY q.destination_country, q.shipping_cost_usd_cents, q.estimated_delivery_min_days
    `;
    return res.status(200).json({ ok: true, quotes: rows });
  } catch (error) {
    if (String(error?.message || "").includes("cj_shipping_quotes")) {
      return res.status(503).json({ ok: false, error: "cj_shipping_quotes_schema_not_applied" });
    }
    return res.status(503).json({ ok: false, error: "cj_shipping_quotes_unavailable" });
  }
};
