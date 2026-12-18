"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DESTINATIONS = ["US", "GB", "DE", "AU", "CA", "FR", "IT", "NL", "BE"];

function dayRange(value) {
  const match = String(value || "").match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/);
  if (!match) return null;
  const min = Number(match[1]);
  const max = Number(match[2]);
  return min <= max ? { min, max } : null;
}

function quoteCost(row) {
  // CJ Freight Calculation Tip returns the carrier base charge as "postage";
  // optional surcharges are separate fields. Older code only inspected
  // totalPostageFee/wrapPostage/discountFee, so ordinary valid CJ rows with
  // postage alone were silently discarded.
  const numeric = value => {
    if (value === null || value === undefined || value === "") return null;
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  };
  // CJ's documented Freight Calculation Tip response nests the charge
  // fields under cjRespDTO (postage, remoteFee, wrapPostage). Some legacy
  // responses expose the same fields at the row root, so support both.
  const charges = row.cjRespDTO && typeof row.cjRespDTO === "object"
    ? row.cjRespDTO : row;
  const total = numeric(row.totalPostageFee) ?? numeric(charges.totalPostageFee);
  if (total !== null) return Math.round(total * 100);

  const postage = numeric(charges.postage) ?? numeric(row.postage);
  if (postage !== null) {
    const remote = numeric(charges.remoteFee) ?? numeric(row.remoteFee) ?? 0;
    const wrap = numeric(charges.wrapPostage) ?? numeric(row.wrapPostage) ?? 0;
    return Math.round((postage + remote + wrap) * 100);
  }

  // Compatibility fallbacks for older CJ response variants.
  const fallback = numeric(row.discountFee) ?? numeric(charges.discountFee) ??
    numeric(row.wrapPostage) ?? numeric(charges.wrapPostage);
  return fallback === null ? null : Math.round(fallback * 100);
}

function chooseQuotes(rows) {
  const valid = (Array.isArray(rows) ? rows : []).map(row => {
    const days = dayRange(row.arrivalTime || row.option?.arrivalTime);
    const cost = quoteCost(row);
    const name = text(row.logisticsName || row.option?.enName || row.channel?.enName, 200);
    if (!days || cost === null || !name || row.error) return null;
    return { name, cost, min: days.min, max: days.max };
  }).filter(Boolean);
  if (!valid.length) return [];

  const cheapest = [...valid].sort((a,b) => a.cost-b.cost || a.max-b.max)[0];
  const fastest = [...valid].sort((a,b) => a.max-b.max || a.min-b.min || a.cost-b.cost)[0];
  const costs = valid.map(x => x.cost);
  const times = valid.map(x => x.max);
  const costRange = Math.max(1, Math.max(...costs)-Math.min(...costs));
  const timeRange = Math.max(1, Math.max(...times)-Math.min(...times));
  const balanced = [...valid].sort((a,b) =>
    ((a.cost-Math.min(...costs))/costRange + (a.max-Math.min(...times))/timeRange) -
    ((b.cost-Math.min(...costs))/costRange + (b.max-Math.min(...times))/timeRange) ||
    a.cost-b.cost
  )[0];

  const selected = new Map();
  for (const [role, item] of [["cheapest",cheapest],["fastest",fastest],["balanced",balanced]]) {
    const key = item.name + "|" + item.cost + "|" + item.min + "|" + item.max;
    if (!selected.has(key)) selected.set(key, { ...item, roles: [] });
    selected.get(key).roles.push(role);
  }
  const values = [...selected.values()];
  const recommended = values.find(x => x.roles.includes("balanced"));
  if (recommended) recommended.roles.push("recommended");
  return values;
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;

    const productId = text(req.body?.productId, 36);
    const mappingId = text(req.body?.mappingId, 36);
    if (mappingId && !UUID.test(mappingId)) return res.status(400).json({ ok: false, error: "invalid_mapping_id" });
    if (!UUID.test(productId)) return res.status(400).json({ ok: false, error: "invalid_product_id" });
    const requested = req.body?.destinationCountries;
    const destinations = Array.isArray(requested) && requested.length
      ? [...new Set(requested.map(x => text(x, 2).toUpperCase()))]
      : DESTINATIONS;
    if (!destinations.length || destinations.some(x => !DESTINATIONS.includes(x))) {
      return res.status(400).json({ ok: false, error: "unsupported_destination_country" });
    }

    const sql = database();
    const mappings = await sql`
      SELECT id, supplier_product_id, supplier_variant_id, supplier_variant_sku,
        warehouse_country, supplier_cost_usd_cents, mapping_status
      FROM product_supplier_mappings
      WHERE product_id = ${productId} AND supplier_code = 'cj' AND mapping_status <> 'disabled'
        AND (${mappingId || null}::uuid IS NULL OR id = ${mappingId || null}::uuid)
      ORDER BY created_at, supplier_variant_id
      LIMIT 2
    `;
    if (!mappings.length) return res.status(404).json({ ok: false, error: "cj_mapping_not_found" });
    if (!mappingId && mappings.length > 1) return res.status(409).json({ ok: false, error: "mapping_id_required" });
    const mapping = mappings[0];
    if (mapping.supplier_cost_usd_cents == null) return res.status(409).json({ ok: false, error: "supplier_cost_missing" });
    const origin = text(mapping.warehouse_country, 2).toUpperCase();
    if (!/^[A-Z]{2}$/.test(origin)) return res.status(409).json({ ok: false, error: "supplier_warehouse_country_required" });

    const product = await cjRequest("/product/query?" + new URLSearchParams({ pid: mapping.supplier_product_id }).toString());
    const detail = product?.data;
    const variant = Array.isArray(detail?.variants)
      ? detail.variants.find(v => String(v.vid) === String(mapping.supplier_variant_id) ||
          (mapping.supplier_variant_sku && String(v.variantSku) === String(mapping.supplier_variant_sku)))
      : null;
    if (!detail || !variant) return res.status(502).json({ ok: false, error: "cj_variant_detail_unavailable" });

    const properties = Array.isArray(detail.productProEnSet) ? detail.productProEnSet : [];
    const weight = Math.round(Number(variant.variantWeight));
    const rawVolume = Number(variant.variantVolume);
    // CJ documents variantVolume / skuVolume in cm³. Preserve the value; do not convert to litres.
    const volume = Number.isFinite(rawVolume) && rawVolume > 0 ? rawVolume : 0;
    const sku = text(variant.variantSku || mapping.supplier_variant_sku, 100);
    if (!properties.length || !Number.isInteger(weight) || weight <= 0 || !volume || !sku) {
      return res.status(502).json({ ok: false, error: "cj_variant_logistics_data_incomplete" });
    }

    const reqDTOS = destinations.map(destination => ({
      srcAreaCode: origin,
      destAreaCode: destination,
      weight,
      wrapWeight: 0,
      volume,
      totalGoodsAmount: Number(mapping.supplier_cost_usd_cents || 0) / 100,
      productProp: properties,
      skuList: [sku],
      freightTrialSkuList: [{
        sku,
        skuQuantity: 1,
        vid: String(variant.vid),
        skuWeight: weight,
        skuVolume: volume,
        productPropList: properties
      }],
      shippingMode: 2
    }));

    const freight = await cjRequest("/logistic/freightCalculateTip", {
      method: "POST",
      body: { reqDTOS }
    });
    const data = Array.isArray(freight?.data) ? freight.data : [];
    const saved = [];
    const unavailable = [];
    for (const destination of destinations) {
      const destinationRows = data.filter(row => String(row.destArea?.shortCode || "").toUpperCase() === destination);
      const selected = chooseQuotes(destinationRows);
      if (!selected.length) {
        unavailable.push(destination);
        continue;
      }
      for (const item of selected) saved.push({
        product_mapping_id: mapping.id,
        origin_country: origin,
        destination_country: destination,
        logistics_name: item.name,
        shipping_cost_usd_cents: item.cost,
        estimated_delivery_min_days: item.min,
        estimated_delivery_max_days: item.max,
        shipment_weight_grams: weight,
        product_properties: properties,
        quote_roles: item.roles
      });
    }
    if (!saved.length) return res.status(502).json({
      ok: false,
      error: "cj_returned_no_usable_shipping_quotes",
      unavailable,
      cjResponseCode: Number.isFinite(Number(freight?.code)) ? Number(freight.code) : null,
      cjResponseMessage: text(freight?.message, 200) || null,
      cjResponseRequestId: text(freight?.requestId, 64) || null,
      responseDataType: Array.isArray(freight?.data) ? "array" : typeof freight?.data,
      responseRowCount: data.length,
      responseRowKeys: data[0] && typeof data[0] === "object" ? Object.keys(data[0]).slice(0, 30) : []
    });

    const inserted = await sql`
      WITH created AS (
        INSERT INTO cj_shipping_quotes (
          product_mapping_id, origin_country, destination_country, logistics_name,
          shipping_cost_usd_cents, estimated_delivery_min_days, estimated_delivery_max_days,
          shipment_weight_grams, product_properties, quote_roles, quoted_at, expires_at
        )
        SELECT x.product_mapping_id, x.origin_country, x.destination_country, x.logistics_name,
          x.shipping_cost_usd_cents, x.estimated_delivery_min_days, x.estimated_delivery_max_days,
          x.shipment_weight_grams, x.product_properties, x.quote_roles, now(), now() + interval '24 hours'
        FROM jsonb_to_recordset(${JSON.stringify(saved)}::jsonb) AS x(
          product_mapping_id uuid, origin_country char(2), destination_country char(2),
          logistics_name text, shipping_cost_usd_cents integer,
          estimated_delivery_min_days integer, estimated_delivery_max_days integer,
          shipment_weight_grams integer, product_properties jsonb, quote_roles text[]
        )
        RETURNING id, destination_country, logistics_name, shipping_cost_usd_cents,
          estimated_delivery_min_days, estimated_delivery_max_days, quote_roles, quoted_at, expires_at
      ),
      logged AS (
        INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
        SELECT ${admin.id}, 'cj_shipping_quotes_refreshed', 'product', ${productId},
          jsonb_build_object(
            'destination_count', ${destinations.length},
            'quote_count', (SELECT count(*) FROM created),
            'unavailable_destinations', ${JSON.stringify(unavailable)}::jsonb
          )
        WHERE EXISTS (SELECT 1 FROM created)
        RETURNING entity_id
      )
      SELECT created.*
      FROM created INNER JOIN logged ON logged.entity_id = ${productId}
    `;
    return res.status(200).json({
      ok: true,
      quoteCount: inserted.length,
      refreshedDestinations: [...new Set(inserted.map(x => x.destination_country))],
      unavailableDestinations: unavailable,
      quotes: inserted
    });
  } catch (error) {
    const reason = String(error?.message || "");
    const safe = ["cj_api_key_missing", "cj_authentication_failed", "cj_api_request_failed", "cj_invalid_json_response"].includes(reason)
      ? reason : "cj_shipping_quote_refresh_failed";
    return res.status(502).json({
      ok: false,
      error: safe,
      cjCode: Number.isFinite(Number(error?.cjCode)) ? Number(error.cjCode) : null,
      cjMessage: text(error?.cjMessage, 240) || null,
      requestId: text(error?.cjRequestId, 64) || null,
      httpStatus: Number.isInteger(error?.httpStatus) ? error.httpStatus : null
    });
  }
};

// Export pure parsers for deterministic regression tests; the API handler remains the default export.
module.exports.quoteCost = quoteCost;
module.exports.chooseQuotes = chooseQuotes;
