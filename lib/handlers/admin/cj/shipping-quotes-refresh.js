"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");
const { chooseQuotes } = require("../../../cj/shipping-quotes");
const { resolveFreightOrigins, selectQuotesByOrigin } = require("../../../cj/freight-origins");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DESTINATIONS = ["US", "GB", "DE", "AU", "CA", "FR", "IT", "NL", "BE"];

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  let stage = "admin_auth";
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
    const preferredOrigin = text(mapping.warehouse_country, 2).toUpperCase();
    if (!/^[A-Z]{2}$/.test(preferredOrigin)) return res.status(409).json({ ok: false, error: "supplier_warehouse_country_required" });

    stage = "cj_product_detail";
    const product = await cjRequest("/product/query?" + new URLSearchParams({ pid: mapping.supplier_product_id }).toString());
    const detail = product?.data;
    const variant = Array.isArray(detail?.variants)
      ? detail.variants.find(v => String(v.vid) === String(mapping.supplier_variant_id) ||
          (mapping.supplier_variant_sku && String(v.variantSku) === String(mapping.supplier_variant_sku)))
      : null;
    if (!detail || !variant) return res.status(502).json({ ok: false, error: "cj_variant_detail_unavailable" });

    const properties = Array.isArray(detail.productProEnSet) ? detail.productProEnSet : [];
    const weight = Math.round(Number(variant.variantWeight));
    if (!Number.isFinite(weight) || weight <= 0) return res.status(409).json({ ok: false, error: "cj_variant_weight_invalid", stage: "cj_product_detail" });
    if (!properties.length) return res.status(409).json({ ok: false, error: "cj_product_properties_missing", stage: "cj_product_detail" });
    const rawVolume = Number(variant.variantVolume);
    // CJ documents variantVolume / skuVolume in cm³. Preserve the value; do not convert to litres.
    const volume = Number.isFinite(rawVolume) && rawVolume > 0 ? rawVolume : 0;
    const sku = text(variant.variantSku || mapping.supplier_variant_sku, 100);
    // CJ explicitly recommends deriving freight origins from the exact variant's
    // inventory response. Warehouse stock and factory stock are distinct.
    stage = "cj_variant_inventory";
    const inventory = await cjRequest("/product/stock/getInventoryByPid?" +
      new URLSearchParams({ pid: mapping.supplier_product_id }).toString());
    const originResolution = resolveFreightOrigins(inventory, variant.vid, preferredOrigin);
    if (!originResolution.ok) return res.status(409).json({
      ok: false,
      error: originResolution.error,
      preferredOrigin
    });
    const origins = originResolution.origins;
    const reqDTOS = origins.flatMap(origin => destinations.map(destination => ({
      srcAreaCode: origin.country,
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
    })));

    // One batched CJ request covers the preferred warehouse and factory
    // fallback origins, avoiding a second 10-point freight-calculation call.
    stage = "cj_freight_calculation";
    const freight = await cjRequest("/logistic/freightCalculateTip", {
      method: "POST",
      body: { reqDTOS }
    });
    const data = Array.isArray(freight?.data) ? freight.data : [];
    const saved = [];
    const unavailable = [];
    const fallbackDestinations = [];
    const selectedOrigins = {};
    for (const destination of destinations) {
      const selected = selectQuotesByOrigin(data, destination, origins, chooseQuotes);
      if (!selected.quotes.length) {
        unavailable.push(destination);
        continue;
      }
      selectedOrigins[destination] = {
        country: selected.origin.country,
        source: selected.origin.source
      };
      if (selected.origin.source === "factory") fallbackDestinations.push(destination);
      for (const item of selected.quotes) saved.push({
        product_mapping_id: mapping.id,
        origin_country: selected.origin.country,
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
      attemptedOrigins: origins,
      responseDataType: Array.isArray(freight?.data) ? "array" : typeof freight?.data,
      responseRowCount: data.length,
      responseRowKeys: data[0] && typeof data[0] === "object" ? Object.keys(data[0]).slice(0, 30) : []
    });

    stage = "cj_quote_persistence";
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
            'destination_count', ${destinations.length}::integer,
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
      preferredOrigin,
      attemptedOrigins: origins,
      selectedOrigins,
      factoryFallbackDestinations: fallbackDestinations,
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
      httpStatus: Number.isInteger(error?.httpStatus) ? error.httpStatus : null,
      stage,
      errorName: text(error?.name, 40) || null,
      errorCode: text(error?.code || error?.cause?.code, 60) || null,
      errorMessage: text(error?.message, 180) || null,
      databaseCode: text(error?.code || error?.cause?.code, 20) || null
    });
  }
};

