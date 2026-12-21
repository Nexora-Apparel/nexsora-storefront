"use strict";
const { timingSafeEqual } = require("node:crypto");
const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { cjRequest } = require("../cj/client");
const { fetchVariantInventory, summarizeInventory } = require("../cj/inventory");
const { chooseQuotes } = require("../cj/shipping-quotes");
const { resolveFreightOrigins, selectQuotesByOrigin } = require("../cj/freight-origins");

const DESTINATIONS = ["US", "GB", "DE", "AU", "CA", "FR", "IT", "NL", "BE"];
const BATCH_SIZE = 25;
const CONCURRENCY = 2;

function authorized(req) {
  const expected = String(process.env.CRON_SECRET || "");
  const match = String(req.headers?.authorization || "").match(/^Bearer\s+(.+)$/i);
  const supplied = match ? match[1] : "";
  if (!expected) return false;
  const a = Buffer.from(expected), b = Buffer.from(supplied);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function refreshInventory(sql, mapping) {
  const result = await fetchVariantInventory(mapping, { request: cjRequest });
  const inventory = summarizeInventory(result.rows);
  const updated = await sql`
    UPDATE product_supplier_mappings
    SET supplier_stock_quantity = ${inventory.totalQuantity},
        supplier_cj_stock_quantity = ${inventory.cjQuantity},
        supplier_factory_stock_quantity = ${inventory.factoryQuantity},
        supplier_inventory_country = ${inventory.country},
        supplier_inventory_warehouse_name = ${inventory.warehouseName},
        supplier_stock_checked_at = now(), supplier_inventory_checked_at = now(), updated_at = now()
    WHERE id = ${mapping.id} AND supplier_code = 'cj' AND mapping_status <> 'disabled'
    RETURNING id
  `;
  if (!updated.length) throw new Error("mapping_disabled_during_refresh");
  await sql`
    INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
    VALUES (NULL, 'cj_inventory_auto_refreshed', 'product', ${mapping.product_id},
      ${JSON.stringify({
        mapping_id: mapping.id, supplier_variant_id: mapping.supplier_variant_id,
        inventory_source: result.source, cj_warehouse_quantity: inventory.cjQuantity,
        factory_quantity: inventory.factoryQuantity, supplier_available: inventory.supplierAvailable
      })}::jsonb)
  `;
  return { source: result.source, cjQuantity: inventory.cjQuantity,
    factoryQuantity: inventory.factoryQuantity, totalQuantity: inventory.totalQuantity };
}

async function refreshFreight(sql, mapping) {
  if (mapping.supplier_cost_usd_cents == null) throw new Error("supplier_cost_missing");
  const preferredOrigin = String(mapping.warehouse_country || "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(preferredOrigin)) throw new Error("supplier_warehouse_country_required");
  const product = await cjRequest("/product/query?" + new URLSearchParams({ pid: mapping.supplier_product_id }).toString());
  const detail = product?.data;
  const variant = Array.isArray(detail?.variants)
    ? detail.variants.find(v => String(v.vid) === String(mapping.supplier_variant_id) ||
        (mapping.supplier_variant_sku && String(v.variantSku) === String(mapping.supplier_variant_sku))) : null;
  if (!detail || !variant) throw new Error("cj_variant_detail_unavailable");
  const properties = Array.isArray(detail.productProEnSet) ? detail.productProEnSet : [];
  const weight = Math.round(Number(variant.variantWeight));
  if (!Number.isFinite(weight) || weight <= 0) throw new Error("cj_variant_weight_invalid");
  if (!properties.length) throw new Error("cj_product_properties_missing");
  const rawVolume = Number(variant.variantVolume);
  const volume = Number.isFinite(rawVolume) && rawVolume > 0 ? rawVolume : 0;
  const sku = String(variant.variantSku || mapping.supplier_variant_sku || "").trim();
  const inventory = await cjRequest("/product/stock/getInventoryByPid?" +
    new URLSearchParams({ pid: mapping.supplier_product_id }).toString());
  const originResolution = resolveFreightOrigins(inventory, variant.vid, preferredOrigin);
  if (!originResolution.ok) throw new Error(originResolution.error);
  const origins = originResolution.origins;
  const reqDTOS = origins.flatMap(origin => DESTINATIONS.map(destination => ({
    srcAreaCode: origin.country, destAreaCode: destination, weight, wrapWeight: 0, volume,
    totalGoodsAmount: Number(mapping.supplier_cost_usd_cents) / 100,
    productProp: properties, skuList: [sku],
    freightTrialSkuList: [{ sku, skuQuantity: 1, vid: String(variant.vid),
      skuWeight: weight, skuVolume: volume, productPropList: properties }],
    shippingMode: 2
  })));
  const freight = await cjRequest("/logistic/freightCalculateTip", { method: "POST", body: { reqDTOS } });
  const data = Array.isArray(freight?.data) ? freight.data : [];
  const saved = [], unavailable = [];
  for (const destination of DESTINATIONS) {
    const selected = selectQuotesByOrigin(data, destination, origins, chooseQuotes);
    if (!selected.quotes.length) { unavailable.push(destination); continue; }
    for (const item of selected.quotes) saved.push({
      product_mapping_id: mapping.id, origin_country: selected.origin.country,
      destination_country: destination, logistics_name: item.name,
      shipping_cost_usd_cents: item.cost, estimated_delivery_min_days: item.min,
      estimated_delivery_max_days: item.max, shipment_weight_grams: weight,
      product_properties: properties, quote_roles: item.roles
    });
  }
  if (!saved.length) throw new Error("cj_returned_no_usable_shipping_quotes");
  const inserted = await sql`
    WITH input AS (
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(saved)}::jsonb) AS x(
        product_mapping_id uuid, origin_country char(2), destination_country char(2),
        logistics_name text, shipping_cost_usd_cents integer,
        estimated_delivery_min_days integer, estimated_delivery_max_days integer,
        shipment_weight_grams integer, product_properties jsonb, quote_roles text[]
      )
    ), updated AS (
      UPDATE cj_shipping_quotes q
      SET quoted_at = now(), expires_at = now() + interval '24 hours'
      FROM input x
      WHERE q.id = (
        SELECT prior.id FROM cj_shipping_quotes prior
        WHERE prior.product_mapping_id = x.product_mapping_id
          AND prior.origin_country = x.origin_country
          AND prior.destination_country = x.destination_country
          AND prior.logistics_name = x.logistics_name
          AND prior.shipping_cost_usd_cents = x.shipping_cost_usd_cents
          AND prior.estimated_delivery_min_days = x.estimated_delivery_min_days
          AND prior.estimated_delivery_max_days = x.estimated_delivery_max_days
          AND prior.shipment_weight_grams = x.shipment_weight_grams
          AND prior.product_properties = x.product_properties
          AND prior.quote_roles = x.quote_roles
        ORDER BY prior.quoted_at DESC LIMIT 1
      )
      RETURNING q.id, q.destination_country
    ), created AS (
      INSERT INTO cj_shipping_quotes (
        product_mapping_id, origin_country, destination_country, logistics_name,
        shipping_cost_usd_cents, estimated_delivery_min_days, estimated_delivery_max_days,
        shipment_weight_grams, product_properties, quote_roles, quoted_at, expires_at
      )
      SELECT x.product_mapping_id, x.origin_country, x.destination_country, x.logistics_name,
        x.shipping_cost_usd_cents, x.estimated_delivery_min_days, x.estimated_delivery_max_days,
        x.shipment_weight_grams, x.product_properties, x.quote_roles, now(), now() + interval '24 hours'
      FROM input x
      WHERE NOT EXISTS (
        SELECT 1 FROM cj_shipping_quotes q
        WHERE q.product_mapping_id = x.product_mapping_id
          AND q.origin_country = x.origin_country
          AND q.destination_country = x.destination_country
          AND q.logistics_name = x.logistics_name
          AND q.shipping_cost_usd_cents = x.shipping_cost_usd_cents
          AND q.estimated_delivery_min_days = x.estimated_delivery_min_days
          AND q.estimated_delivery_max_days = x.estimated_delivery_max_days
          AND q.shipment_weight_grams = x.shipment_weight_grams
          AND q.product_properties = x.product_properties
          AND q.quote_roles = x.quote_roles
      )
      RETURNING id, destination_country
    ), refreshed AS (
      SELECT * FROM updated UNION ALL SELECT * FROM created
    ), logged AS (
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      SELECT NULL, 'cj_shipping_quotes_auto_refreshed', 'product', ${mapping.product_id},
        jsonb_build_object('mapping_id', ${mapping.id}::uuid, 'quote_count', count(*)::integer,
          'unavailable_destinations', ${JSON.stringify(unavailable)}::jsonb)
      FROM refreshed RETURNING entity_id
    )
    SELECT refreshed.id, refreshed.destination_country
    FROM refreshed INNER JOIN logged ON logged.entity_id = ${mapping.product_id}
  `;
  return { quoteCount: inserted.length, unavailableDestinations: unavailable };
}

function safeFailureDetails(error) {
  return {
    code: String(error?.message || "cj_refresh_failed").slice(0, 80),
    errorName: String(error?.name || "Error").slice(0, 40),
    httpStatus: Number.isInteger(error?.httpStatus) ? error.httpStatus : null,
    cjCode: Number.isFinite(error?.cjCode) ? error.cjCode : null,
    cjRequestId: String(error?.cjRequestId || "").slice(0, 64) || null
  };
}

async function processOne(sql, mapping) {
  const result = { mappingId: mapping.id, productId: mapping.product_id, inventory: null, freight: null, errors: [] };
  try { result.inventory = await refreshInventory(sql, mapping); }
  catch (error) { result.errors.push({ stage: "inventory", ...safeFailureDetails(error) }); }
  try { result.freight = await refreshFreight(sql, mapping); }
  catch (error) { result.errors.push({ stage: "freight", ...safeFailureDetails(error) }); }
  if (result.errors.length) {
    await sql`INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      VALUES (NULL, 'cj_auto_refresh_failed', 'product', ${mapping.product_id},
        ${JSON.stringify({ mapping_id: mapping.id, errors: result.errors })}::jsonb)`;
  }
  return result;
}

async function runPool(items, worker) {
  const results = new Array(items.length);
  let next = 0;
  async function run() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, run));
  return results;
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  if (!authorized(req)) return res.status(process.env.CRON_SECRET ? 401 : 503).json({
    ok: false, error: process.env.CRON_SECRET ? "unauthorized" : "cj_refresh_worker_not_configured"
  });
  try {
    const sql = database();
    const mappings = await sql`
      SELECT m.id, m.product_id, m.supplier_product_id, m.supplier_variant_id,
        m.supplier_variant_sku, m.supplier_cost_usd_cents, m.warehouse_country
      FROM product_supplier_mappings m
      WHERE m.supplier_code = 'cj' AND m.mapping_status <> 'disabled'
      ORDER BY COALESCE((
        SELECT max(a.created_at) FROM audit_events a
        WHERE a.action IN ('cj_inventory_auto_refreshed', 'cj_shipping_quotes_auto_refreshed', 'cj_auto_refresh_failed')
          AND a.metadata->>'mapping_id' = m.id::text
      ), 'epoch'::timestamptz) ASC, m.created_at ASC
      LIMIT ${BATCH_SIZE}
    `;
    const results = await runPool(mappings, mapping => processOne(sql, mapping));
    const failed = results.filter(item => item.errors.length);
    return res.status(200).json({
      ok: failed.length === 0, processed: results.length, batchSize: BATCH_SIZE,
      concurrency: CONCURRENCY, inventoryRefreshed: results.filter(item => item.inventory).length,
      freightRefreshed: results.filter(item => item.freight).length, failed: failed.length, results
    });
  } catch (error) {
    console.error("[cj-auto-refresh] worker failed", {
      name: String(error?.name || "Error").slice(0, 80), code: String(error?.code || "").slice(0, 40)
    });
    return res.status(503).json({ ok: false, error: "cj_refresh_worker_unavailable" });
  }
};
