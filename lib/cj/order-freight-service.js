"use strict";

const { cjRequest } = require("./client");
const { buildOrderFreightRequest } = require("./order-freight");
const { chooseQuotes } = require("./shipping-quotes");
const { resolveFreightOrigins, selectCommonFreightOrigin } = require("./freight-origins");

const DESTINATIONS = new Set(["US","GB","DE","AU","CA","FR","IT","NL","BE"]);

async function refreshOrderFreight({ sql, orderId, actorAdminId = null } = {}) {
  if (!sql || !orderId) throw new Error("cj_order_freight_dependencies_missing");
  const orders = await sql`
    SELECT o.id,o.order_number,o.status::text AS status,o.payment_verified_at,o.shipping_address,
      EXISTS(SELECT 1 FROM payment_attempts pa WHERE pa.order_id=o.id AND pa.status='successful' AND pa.verified_at IS NOT NULL)
      AND NOT EXISTS(SELECT 1 FROM payment_attempts pa WHERE pa.order_id=o.id AND pa.status IN ('refunded','disputed')) AS payment_ok
    FROM orders o WHERE o.id=${orderId} LIMIT 1
  `;
  if (!orders.length) throw new Error("order_not_found");
  const order = orders[0];
  if (order.status !== "paid" || !order.payment_verified_at || !order.payment_ok) throw new Error("order_payment_not_fully_verified");
  const destination = String(order.shipping_address?.countryCode || order.shipping_address?.country_code || "").toUpperCase();
  if (destination === "NG") return { skipped: true, reason: "nigeria_orders_are_owner_fulfilled", quotes: [] };
  if (!DESTINATIONS.has(destination)) return { skipped: true, reason: "unsupported_destination_country", quotes: [] };

  const items = await sql`
    SELECT oi.id AS order_item_id,oi.product_name_snapshot,oi.variant_label_snapshot,oi.variant_sku_snapshot,oi.quantity,
      psm.id AS mapping_id,psm.supplier_product_id,psm.supplier_variant_id,psm.supplier_variant_sku,
      psm.supplier_cost_usd_cents,psm.warehouse_country,psm.mapping_status
    FROM order_items oi
    LEFT JOIN product_supplier_mappings psm
      ON psm.product_id=oi.product_id AND psm.supplier_code='cj'
      AND psm.store_variant_id IS NOT DISTINCT FROM oi.product_variant_id_snapshot
    WHERE oi.order_id=${orderId} ORDER BY oi.id
  `;
  if (!items.length) throw new Error("order_has_no_items");
  const incomplete = items.find(item => !item.mapping_id || item.mapping_status !== "verified" || item.supplier_cost_usd_cents == null);
  if (incomplete) throw new Error("exact_cj_variant_mapping_and_cost_required");

  const productIds = [...new Set(items.map(item => String(item.supplier_product_id)))];
  const details = new Map(), inventories = new Map();
  for (const productId of productIds) {
    const detail = await cjRequest("/product/query?" + new URLSearchParams({ pid: productId }).toString());
    if (!detail?.data) throw new Error("cj_product_detail_unavailable");
    details.set(productId, detail.data);
    inventories.set(productId, await cjRequest("/product/stock/getInventoryByPid?" + new URLSearchParams({ pid: productId }).toString()));
  }

  const freightLines = [], snapshotLines = [], originLists = [];
  for (const item of items) {
    const productId = String(item.supplier_product_id);
    const detail = details.get(productId);
    const variant = Array.isArray(detail?.variants) ? detail.variants.find(v =>
      String(v.vid) === String(item.supplier_variant_id) ||
      (item.supplier_variant_sku && String(v.variantSku) === String(item.supplier_variant_sku))
    ) : null;
    if (!variant) throw new Error("cj_variant_detail_unavailable");
    const preferredOrigin = String(item.warehouse_country || "").toUpperCase();
    const resolution = resolveFreightOrigins(inventories.get(productId), variant.vid, preferredOrigin);
    if (!resolution.ok) throw new Error(resolution.error);
    originLists.push(resolution.origins);
    freightLines.push({
      originCountry: preferredOrigin, supplierProductId: productId,
      supplierVariantId: String(item.supplier_variant_id),
      sku: String(variant.variantSku || item.supplier_variant_sku || "").slice(0,100),
      quantity: Number(item.quantity), unitWeightGrams: Math.round(Number(variant.variantWeight)),
      unitVolumeCm3: Number(variant.variantVolume),
      supplierUnitCostUsdCents: Number(item.supplier_cost_usd_cents),
      productProperties: Array.isArray(detail.productProEnSet) ? detail.productProEnSet : []
    });
    snapshotLines.push({
      orderItemId: item.order_item_id, mappingId: item.mapping_id,
      productName: item.product_name_snapshot, variantLabel: item.variant_label_snapshot,
      variantSku: item.variant_sku_snapshot, quantity: Number(item.quantity),
      supplierProductId: productId, supplierVariantId: String(item.supplier_variant_id),
      supplierVariantSku: String(variant.variantSku || item.supplier_variant_sku || "").slice(0,100),
      supplierUnitCostUsdCents: Number(item.supplier_cost_usd_cents)
    });
  }

  const commonOrigin = selectCommonFreightOrigin(originLists);
  if (!commonOrigin) throw new Error("no_common_cj_freight_origin_for_order");
  for (const line of freightLines) line.originCountry = commonOrigin.country;
  const aggregate = buildOrderFreightRequest(freightLines);
  if (!aggregate.ok) throw new Error(aggregate.error);
  const response = await cjRequest("/logistic/freightCalculateTip", {
    method: "POST",
    body: { reqDTOS: [{
      srcAreaCode: aggregate.originCountry, destAreaCode: destination,
      weight: aggregate.totalWeightGrams, wrapWeight: 0, volume: aggregate.totalVolumeCm3,
      totalGoodsAmount: aggregate.totalGoodsAmount, productProp: aggregate.productProperties,
      skuList: aggregate.skuList, freightTrialSkuList: aggregate.freightTrialSkuList, shippingMode: 2
    }] }
  });
  const rows = Array.isArray(response?.data) ? response.data : [];
  const usable = rows.filter(row =>
    String(row.destArea?.shortCode || "").toUpperCase() === destination &&
    String(row.srcArea?.shortCode || "").toUpperCase() === aggregate.originCountry
  );
  // chooseQuotes returns domain fields (name/cost/min/max/roles); persist using
  // the exact snake_case keys consumed by jsonb_to_recordset below.
  const quotes = chooseQuotes(usable).map(quote => ({
    logistics_name: quote.name,
    shipping_cost_usd_cents: quote.cost,
    estimated_delivery_min_days: quote.min,
    estimated_delivery_max_days: quote.max,
    quote_roles: quote.roles
  }));
  if (!quotes.length) throw new Error("cj_returned_no_usable_order_freight_quotes");
  const lineSnapshot = snapshotLines.map((line,index) => ({ ...line, ...freightLines[index] }));
  const saved = await sql`
    WITH inserted AS (
      INSERT INTO cj_order_freight_quotes(
        order_id,origin_country,destination_country,logistics_name,shipping_cost_usd_cents,
        estimated_delivery_min_days,estimated_delivery_max_days,shipment_weight_grams,
        shipment_volume_cm3,supplier_goods_total_usd_cents,product_properties,line_items,
        quote_roles,quoted_at,expires_at
      )
      SELECT ${orderId},${aggregate.originCountry},${destination},x.logistics_name,x.shipping_cost_usd_cents,
        x.estimated_delivery_min_days,x.estimated_delivery_max_days,${aggregate.totalWeightGrams},
        ${aggregate.totalVolumeCm3},${aggregate.totalGoodsUsdCents},${JSON.stringify(aggregate.productProperties)}::jsonb,
        ${JSON.stringify(lineSnapshot)}::jsonb,x.quote_roles,now(),now()+interval '24 hours'
      FROM jsonb_to_recordset(${JSON.stringify(quotes)}::jsonb) AS x(
        logistics_name text,shipping_cost_usd_cents integer,
        estimated_delivery_min_days integer,estimated_delivery_max_days integer,quote_roles text[]
      )
      RETURNING id,logistics_name,shipping_cost_usd_cents,estimated_delivery_min_days,
        estimated_delivery_max_days,shipment_weight_grams,shipment_volume_cm3,quoted_at,expires_at,quote_roles
    ),
    logged AS (
      INSERT INTO audit_events (actor_admin_id,action,entity_type,entity_id,metadata)
      SELECT ${actorAdminId},'cj_order_freight_quotes_refreshed','order',${orderId},
        jsonb_build_object('destination_country',${destination}::text,'quote_count',(SELECT count(*) FROM inserted),
          'line_count',${items.length}::integer,'weight_grams',${aggregate.totalWeightGrams}::integer,
          'goods_total_usd_cents',${aggregate.totalGoodsUsdCents}::bigint)
      WHERE ${actorAdminId}::uuid IS NOT NULL AND EXISTS (SELECT 1 FROM inserted)
      RETURNING entity_id
    )
    SELECT * FROM inserted
  `;
  return {
    orderId, destinationCountry: destination, originCountry: aggregate.originCountry,
    originSource: commonOrigin.source, weightGrams: aggregate.totalWeightGrams,
    volumeCm3: aggregate.totalVolumeCm3, supplierGoodsTotalUsdCents: aggregate.totalGoodsUsdCents,
    quotes: saved
  };
}

module.exports = { refreshOrderFreight };
