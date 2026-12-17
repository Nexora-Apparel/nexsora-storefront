"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");
const { buildOrderFreightRequest } = require("../../../cj/order-freight");

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DESTINATIONS = ["US", "GB", "DE", "AU", "CA", "FR", "IT", "NL", "BE"];

function dayRange(value) {
  const match = String(value || "").match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/);
  if (!match) return null;
  const min = Number(match[1]), max = Number(match[2]);
  return min <= max ? { min, max } : null;
}
function quoteCost(row) {
  const amount = Number(row.totalPostageFee ?? row.wrapPostage ?? row.discountFee);
  return Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 100) : null;
}
function chooseQuotes(rows) {
  const valid = (Array.isArray(rows) ? rows : []).map(row => {
    const days = dayRange(row.arrivalTime || row.option?.arrivalTime);
    const cost = quoteCost(row);
    const name = text(row.option?.enName || row.channel?.enName || row.logisticsName, 200);
    return days && cost !== null && name && !row.error ? { name, cost, min: days.min, max: days.max } : null;
  }).filter(Boolean);
  if (!valid.length) return [];
  const cheapest = [...valid].sort((a,b)=>a.cost-b.cost||a.max-b.max)[0];
  const fastest = [...valid].sort((a,b)=>a.max-b.max||a.min-b.min||a.cost-b.cost)[0];
  const costs=valid.map(x=>x.cost), times=valid.map(x=>x.max);
  const costRange=Math.max(1,Math.max(...costs)-Math.min(...costs));
  const timeRange=Math.max(1,Math.max(...times)-Math.min(...times));
  const balanced=[...valid].sort((a,b)=>
    ((a.cost-Math.min(...costs))/costRange+(a.max-Math.min(...times))/timeRange)-
    ((b.cost-Math.min(...costs))/costRange+(b.max-Math.min(...times))/timeRange)||a.cost-b.cost
  )[0];
  const selected=new Map();
  for(const [role,item] of [["cheapest",cheapest],["fastest",fastest],["balanced",balanced]]) {
    const key=item.name+"|"+item.cost+"|"+item.min+"|"+item.max;
    if(!selected.has(key))selected.set(key,{...item,roles:[]});
    selected.get(key).roles.push(role);
  }
  const values=[...selected.values()], recommended=values.find(x=>x.roles.includes("balanced"));
  if(recommended)recommended.roles.push("recommended");
  return values;
}

module.exports = async (req,res) => {
  setSecurityHeaders(res);
  if(req.method!=="POST")return rejectMethod(res,["POST"]);
  try {
    const admin=await requireAdmin(req,res,true);
    if(!admin)return;
    const orderId=text(req.body?.orderId,36);
    if(!UUID.test(orderId))return res.status(400).json({ok:false,error:"invalid_order_id"});
    const sql=database();
    const orders=await sql`
      SELECT o.id,o.order_number,o.status::text AS status,o.payment_verified_at,o.shipping_address,
        EXISTS(SELECT 1 FROM payment_attempts pa WHERE pa.order_id=o.id AND pa.status='successful' AND pa.verified_at IS NOT NULL)
        AND NOT EXISTS(SELECT 1 FROM payment_attempts pa WHERE pa.order_id=o.id AND pa.status IN ('refunded','disputed')) AS payment_ok
      FROM orders o WHERE o.id=${orderId} LIMIT 1
    `;
    if(!orders.length)return res.status(404).json({ok:false,error:"order_not_found"});
    const order=orders[0];
    if(order.status!=="paid"||!order.payment_verified_at||!order.payment_ok)
      return res.status(409).json({ok:false,error:"order_payment_not_fully_verified"});
    const address=order.shipping_address||{};
    const destination=String(address.countryCode||address.country_code||"").toUpperCase();
    if(destination==="NG")return res.status(409).json({ok:false,error:"nigeria_orders_are_owner_fulfilled"});
    if(!DESTINATIONS.includes(destination))return res.status(409).json({ok:false,error:"unsupported_destination_country"});

    const items=await sql`
      SELECT oi.id AS order_item_id,oi.product_name_snapshot,oi.variant_label_snapshot,oi.variant_sku_snapshot,oi.quantity,
        psm.id AS mapping_id,psm.supplier_product_id,psm.supplier_variant_id,psm.supplier_variant_sku,
        psm.supplier_cost_usd_cents,psm.warehouse_country,psm.mapping_status
      FROM order_items oi
      LEFT JOIN product_supplier_mappings psm
        ON psm.product_id=oi.product_id AND psm.supplier_code='cj'
        AND psm.store_variant_id IS NOT DISTINCT FROM oi.product_variant_id_snapshot
      WHERE oi.order_id=${orderId} ORDER BY oi.id
    `;
    if(!items.length)return res.status(409).json({ok:false,error:"order_has_no_items"});
    const incomplete=items.find(x=>!x.mapping_id||x.mapping_status!=="verified"||x.supplier_cost_usd_cents==null);
    if(incomplete)return res.status(409).json({ok:false,error:"exact_cj_variant_mapping_and_cost_required",orderItemId:incomplete.order_item_id});

    const origins=[...new Set(items.map(x=>String(x.warehouse_country||"CN").toUpperCase()))];
    if(origins.length!==1||!/^[A-Z]{2}$/.test(origins[0])||origins[0]==="NG")
      return res.status(409).json({ok:false,error:"mixed_or_invalid_supplier_origins"});
    const detailsByProduct=new Map();
    for(const productId of [...new Set(items.map(x=>String(x.supplier_product_id)))]) {
      const response=await cjRequest("/product/query?"+new URLSearchParams({pid:productId}).toString());
      if(!response?.data)return res.status(502).json({ok:false,error:"cj_product_detail_unavailable"});
      detailsByProduct.set(productId,response.data);
    }
    const freightLines=[];
    const snapshotLines=[];
    for(const item of items) {
      const detail=detailsByProduct.get(String(item.supplier_product_id));
      const variant=Array.isArray(detail?.variants)?detail.variants.find(v=>
        String(v.vid)===String(item.supplier_variant_id)||
        (item.supplier_variant_sku&&String(v.variantSku)===String(item.supplier_variant_sku))
      ):null;
      if(!variant)return res.status(502).json({ok:false,error:"cj_variant_detail_unavailable",orderItemId:item.order_item_id});
      freightLines.push({
        originCountry:origins[0],supplierProductId:String(item.supplier_product_id),
        supplierVariantId:String(item.supplier_variant_id),
        sku:text(variant.variantSku||item.supplier_variant_sku,100),
        quantity:Number(item.quantity),unitWeightGrams:Math.round(Number(variant.variantWeight)),
        unitVolumeCm3:Number(variant.variantVolume)/1000,
        supplierUnitCostUsdCents:Number(item.supplier_cost_usd_cents),
        productProperties:Array.isArray(detail.productProEnSet)?detail.productProEnSet:[]
      });
      snapshotLines.push({
        orderItemId:item.order_item_id,mappingId:item.mapping_id,productName:item.product_name_snapshot,
        variantLabel:item.variant_label_snapshot,variantSku:item.variant_sku_snapshot,
        quantity:Number(item.quantity),supplierProductId:String(item.supplier_product_id),
        supplierVariantId:String(item.supplier_variant_id),
        supplierVariantSku:text(variant.variantSku||item.supplier_variant_sku,100),
        supplierUnitCostUsdCents:Number(item.supplier_cost_usd_cents)
      });
    }
    const aggregate=buildOrderFreightRequest(freightLines);
    if(!aggregate.ok)return res.status(409).json({ok:false,error:aggregate.error,lineIndex:aggregate.index??null});
    const response=await cjRequest("/logistic/freightCalculateTip",{
      method:"POST",
      body:{reqDTOS:[{
        srcAreaCode:aggregate.originCountry,destAreaCode:destination,
        weight:aggregate.totalWeightGrams,wrapWeight:0,volume:aggregate.totalVolumeCm3,
        totalGoodsAmount:aggregate.totalGoodsAmount,productProp:aggregate.productProperties,
        skuList:aggregate.skuList,freightTrialSkuList:aggregate.freightTrialSkuList,shippingMode:2
      }]}
    });
    const rows=Array.isArray(response?.data)?response.data:[];
    const destinationRows=rows.filter(row=>String(row.destArea?.shortCode||"").toUpperCase()===destination);
    const quotes=chooseQuotes(destinationRows);
    if(!quotes.length)return res.status(502).json({ok:false,error:"cj_returned_no_usable_order_freight_quotes"});
    const lineSnapshot=snapshotLines.map((line,index)=>({...line,...freightLines[index]}));
    const saved=await sql`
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
        SELECT ${admin.id},'cj_order_freight_quotes_refreshed','order',${orderId},
          jsonb_build_object(
            'destination_country',${destination},'quote_count',(SELECT count(*) FROM inserted),
            'line_count',${items.length},'weight_grams',${aggregate.totalWeightGrams},
            'goods_total_usd_cents',${aggregate.totalGoodsUsdCents}
          )
        WHERE EXISTS (SELECT 1 FROM inserted)
        RETURNING entity_id
      )
      SELECT inserted.*
      FROM inserted INNER JOIN logged ON logged.entity_id=${orderId}
    `;
    return res.status(200).json({ok:true,orderId,destinationCountry:destination,
      weightGrams:aggregate.totalWeightGrams,volumeCm3:aggregate.totalVolumeCm3,
      supplierGoodsTotalUsdCents:aggregate.totalGoodsUsdCents,quotes:saved});
  } catch(error) {
    const reason=String(error?.message||"");
    const safe=["cj_api_key_missing","cj_authentication_failed","cj_api_request_failed"].includes(reason)?reason:"cj_order_freight_refresh_failed";
    return res.status(502).json({ok:false,error:safe});
  }
};
