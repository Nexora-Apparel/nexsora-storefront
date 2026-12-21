"use strict";
const { cjRequest, cjOrderRequest } = require("./client");
const { fetchVariantInventory, summarizeInventory } = require("./inventory");
const { destinationCode, isRecipientAddressComplete } = require("./order-draft-validation");

function buildCreateOrderPayload({ order, items, freight }) {
  const sandboxRequested = process.env.CJ_ORDER_SANDBOX === "true";
  if (sandboxRequested && process.env.VERCEL_ENV === "production") throw new Error("cj_sandbox_forbidden_in_production");
  if (process.env.VERCEL_ENV === "preview" && process.env.NEXSORA_ORDER_CREATION_READY === "true" && !sandboxRequested) {
    throw new Error("cj_preview_sandbox_required");
  }
  const address = order.shipping_address || {};
  const destination = destinationCode(address);
  const lines = items.map(item => {
    const vid = String(item.supplier_variant_id || "").trim();
    const sku = String(item.supplier_variant_sku || "").trim();
    if (!/^[0-9]{10,30}$/.test(vid) || !/^[A-Za-z0-9_-]{3,100}$/.test(sku)) {
      throw new Error("cj_exact_variant_reference_invalid");
    }
    return { vid, sku, quantity: Number(item.quantity), storeLineItemId: String(item.order_item_id) };
  });
  if (!destination || destination === "NG") throw new Error("cj_destination_not_supported");
  if (!isRecipientAddressComplete(order)) throw new Error("cj_recipient_address_incomplete");
  if (!freight || !String(freight.logistics_name || "").trim()) throw new Error("cj_logistics_name_missing");
  if (!/^[A-Z]{2}$/.test(String(freight.origin_country || "").toUpperCase())) throw new Error("cj_freight_origin_missing");
  if (!lines.length || lines.some(line => !Number.isInteger(line.quantity) || line.quantity < 1)) throw new Error("cj_order_lines_invalid");
  const orderNumber = String(order.order_number || "").trim();
  if (!orderNumber || /[\r\n\t]/.test(orderNumber) || orderNumber.length > 100) throw new Error("cj_order_number_invalid");
  return {
    orderNumber,
    shippingCountryCode: destination,
    shippingCountry: String(address.countryName || address.country || destination).trim(),
    shippingProvince: String(address.state || address.province || address.region || "").slice(0, 50),
    shippingCity: String(address.city || "").slice(0, 50),
    shippingCounty: String(address.county || "").slice(0, 50),
    shippingZip: String(address.postalCode || address.zip || address.postcode || "").slice(0, 20),
    shippingPhone: String(order.customer_phone || "").slice(0, 20),
    shippingCustomerName: String(order.customer_name || "").slice(0, 50),
    shippingAddress: String(address.line1 || "").slice(0, 500),
    shippingAddress2: String(address.line2 || address.address2 || "").slice(0, 500),
    email: String(order.customer_email || "").slice(0, 50),
    logisticName: String(freight.logistics_name).trim().slice(0, 50),
    fromCountryCode: String(freight.origin_country).trim().toUpperCase(),
    payType: 3,
    isSandbox: sandboxRequested ? 1 : 0,
    shopLogisticsType: 2,
    orderFlow: 1,
    products: lines
  };
}
function safeText(value, max=180) {
  return String(value || "").replace(/[\r\n\t]/g, " ").slice(0, max);
}
async function readCJOrderState({ orderId, orderNumber, readRequest }) {
  const response = await readRequest(
    "/shopping/order/getOrderDetail?orderId=" + encodeURIComponent(String(orderId)),
    { method: "GET" }
  );
  const data = response?.data || {};
  if (String(data.orderNum || "").trim() !== String(orderNumber || "").trim()) {
    throw new Error("cj_order_reconciliation_identity_mismatch");
  }
  return data;
}
async function submitPaidOrderToCJ({ sql, orderId, readRequest=cjRequest, orderRequest=cjOrderRequest }={}) {
  if (!sql || typeof readRequest !== "function" || typeof orderRequest !== "function") throw new Error("cj_submission_dependencies_missing");
  if (process.env.NEXSORA_ORDER_CREATION_READY !== "true") return { skipped:true, reason:"production_order_creation_gate_closed" };
  if (!process.env.CJ_ORDER_API_KEY) throw new Error("cj_order_api_key_missing");
  const q = (statement, params=[]) => sql.query(statement, params);
  const orders = await q(
    "SELECT o.id,o.order_number,o.status::text AS status,o.payment_verified_at,o.shipping_address,o.customer_name,o.customer_email,o.customer_phone,"+
    "EXISTS(SELECT 1 FROM payment_attempts pa WHERE pa.order_id=o.id AND pa.status='successful' AND pa.verified_at IS NOT NULL) "+
    "AND NOT EXISTS(SELECT 1 FROM payment_attempts pa WHERE pa.order_id=o.id AND pa.status IN ('refunded','disputed')) AS payment_is_valid "+
    "FROM orders o WHERE o.id=$1 LIMIT 1",[orderId]);
  const order=orders[0];
  if (!order || order.status!=="paid" || !order.payment_verified_at || !order.payment_is_valid) throw new Error("cj_customer_payment_not_verified");
  const destination=destinationCode(order.shipping_address);
  if (!destination || destination==="NG") return { skipped:true, reason:"owner_fulfilled_destination" };
  if (!isRecipientAddressComplete(order)) throw new Error("cj_recipient_address_incomplete");

  const items=await q(
    "SELECT oi.id AS order_item_id,oi.product_id,oi.product_name_snapshot,oi.product_variant_id_snapshot,oi.variant_label_snapshot,oi.variant_sku_snapshot,oi.quantity,"+
    "psm.id AS mapping_id,psm.supplier_product_id,psm.supplier_variant_id,psm.supplier_variant_sku,psm.supplier_cost_usd_cents,psm.warehouse_country,psm.mapping_status "+
    "FROM order_items oi LEFT JOIN product_supplier_mappings psm ON psm.product_id=oi.product_id AND psm.supplier_code='cj' "+
    "AND psm.store_variant_id IS NOT DISTINCT FROM oi.product_variant_id_snapshot WHERE oi.order_id=$1 ORDER BY oi.id",[orderId]);
  if (!items.length) throw new Error("cj_order_has_no_items");
  for (const item of items) {
    if (!item.mapping_id || item.mapping_status!=="verified") throw new Error("cj_exact_variant_mapping_not_owner_approved");
    if (item.supplier_cost_usd_cents==null) throw new Error("cj_supplier_cost_missing");
  }

  const freightRows=await q(
    "SELECT id,origin_country,destination_country,logistics_name,shipping_cost_usd_cents,estimated_delivery_min_days,estimated_delivery_max_days,"+
    "shipment_weight_grams,shipment_volume_cm3,supplier_goods_total_usd_cents,line_items,quoted_at,expires_at "+
    "FROM cj_order_freight_quotes WHERE order_id=$1 AND destination_country=$2 AND expires_at>now() "+
    "ORDER BY (quote_roles @> ARRAY['recommended']::text[]) DESC,quoted_at DESC LIMIT 1",[orderId,destination]);
  if (!freightRows.length) throw new Error("cj_fresh_order_freight_quote_required");
  const freight=freightRows[0], quoteLines=Array.isArray(freight.line_items)?freight.line_items:[];
  const origins=[...new Set(items.map(item=>String(item.warehouse_country||"CN").toUpperCase()))];
  const goodsTotal=items.reduce((sum,item)=>sum+Number(item.supplier_cost_usd_cents||0)*Number(item.quantity||0),0);
  if (origins.length!==1 || freight.origin_country!==origins[0] || Number(freight.supplier_goods_total_usd_cents)!==goodsTotal) {
    throw new Error("cj_order_changed_since_freight_quote");
  }
  if (quoteLines.length!==items.length || items.some(item=>{
    const line=quoteLines.find(x=>String(x.orderItemId)===String(item.order_item_id));
    return !line || String(line.mappingId)!==String(item.mapping_id) ||
      String(line.supplierProductId)!==String(item.supplier_product_id) ||
      String(line.supplierVariantId)!==String(item.supplier_variant_id) ||
      Number(line.quantity)!==Number(item.quantity) ||
      Number(line.supplierUnitCostUsdCents)!==Number(item.supplier_cost_usd_cents);
  })) throw new Error("cj_order_changed_since_freight_quote");

  const lineDrafts=[];
  for (const item of items) {
    const inventoryResult=await fetchVariantInventory(item,{request:readRequest});
    const inventory=summarizeInventory(inventoryResult.rows);
    if (inventory.totalQuantity<Number(item.quantity)) throw new Error("cj_exact_variant_stock_insufficient");
    await q(
      "UPDATE product_supplier_mappings SET supplier_stock_quantity=$1,supplier_cj_stock_quantity=$2,supplier_factory_stock_quantity=$3,"+
      "supplier_inventory_country=$4,supplier_inventory_warehouse_name=$5,supplier_stock_checked_at=now(),supplier_inventory_checked_at=now(),updated_at=now() WHERE id=$6",
      [inventory.totalQuantity,inventory.cjQuantity,inventory.factoryQuantity,inventory.country,inventory.warehouseName,item.mapping_id]);
    lineDrafts.push({
      orderItemId:item.order_item_id,productName:item.product_name_snapshot,variantLabel:item.variant_label_snapshot,
      quantity:Number(item.quantity),supplierProductId:item.supplier_product_id,supplierVariantId:item.supplier_variant_id,
      supplierVariantSku:item.supplier_variant_sku,supplierUnitCostUsdCents:Number(item.supplier_cost_usd_cents),
      supplierInventory:{cjWarehouse:inventory.cjQuantity,factory:inventory.factoryQuantity},
      sourcingNote:inventory.factoryQuantity>0?"Factory inventory confirmed for this exact CJ variant.":"CJ warehouse inventory confirmed for this exact CJ variant."
    });
  }

  // Revalidate the exact freight quote immediately before any external CJ mutation.
  // Inventory lookups above may take long enough for a quote to expire.
  const finalFreightCheck=await q(
    "SELECT id FROM cj_order_freight_quotes WHERE id=$1 AND order_id=$2 AND destination_country=$3 AND expires_at>now()+interval '30 seconds' LIMIT 1",
    [freight.id,orderId,destination]);
  if (!finalFreightCheck.length) throw new Error("cj_order_freight_quote_expired_before_submission");

  const createPayload=buildCreateOrderPayload({order,items,freight});
  const draftPayload={
    orderNumber:order.order_number,destinationCountry:destination,
    recipient:{name:order.customer_name||"",phone:order.customer_phone||"",email:order.customer_email||"",address:order.shipping_address||{}},
    currency:"USD",lines:lineDrafts,supplierGoodsTotalUsdCents:goodsTotal,
    freight:{quoteId:freight.id,carrier:freight.logistics_name,costUsdCents:Number(freight.shipping_cost_usd_cents),
      estimatedMinDays:Number(freight.estimated_delivery_min_days),estimatedMaxDays:Number(freight.estimated_delivery_max_days),
      originCountry:freight.origin_country,quotedAt:freight.quoted_at,expiresAt:freight.expires_at},
    supplierFreightTotalUsdCents:Number(freight.shipping_cost_usd_cents),preparedAt:new Date().toISOString(),
    instructions:"CJ supplier order is created unpaid. Owner must pay manually in My CJ. NEXSORA never deducts CJ balance."
  };
  await q(
    "INSERT INTO cj_supplier_order_drafts(order_id,order_number,destination_country,draft_payload,status,cj_last_attempt_at) "+
    "VALUES($1,$2,$3,$4::jsonb,'pending_review',NULL) ON CONFLICT(order_id) DO NOTHING",
    [orderId,order.order_number,destination,JSON.stringify(draftPayload)]);
  const existingRows=await q(
    "SELECT id,status,cj_order_id,cj_shipments_id,cj_pay_id,cj_last_attempt_at FROM cj_supplier_order_drafts WHERE order_id=$1 LIMIT 1",[orderId]);
  const existing=existingRows[0];
  if (!existing) throw new Error("cj_submission_record_missing");
  if (["awaiting_manual_payment","paid","shipped","delivered"].includes(existing.status)) {
    return {duplicate:true,status:existing.status,cjOrderId:existing.cj_order_id};
  }
  // A stale "submitting" row is ambiguous, not permission to replay a supplier-order
  // mutation. CJ may have accepted createOrderV2/addCart before NEXSORA lost the reply.
  // Require explicit reconciliation before any subsequent external mutation.
  if (existing.status==="submitting") {
    return {duplicate:true,status:"manual_review_required",cjOrderId:existing.cj_order_id||null};
  }
  const claimed=await q(
    "UPDATE cj_supplier_order_drafts SET status='submitting',cj_last_attempt_at=now(),cj_error_code=NULL,cj_error_message=NULL,draft_payload=$1::jsonb,updated_at=now() "+
    "WHERE id=$2 AND status IN ('pending_review','cj_created') "+
    "RETURNING id,cj_order_id,cj_shipments_id,cj_pay_id",
    [JSON.stringify(draftPayload),existing.id]);
  if (!claimed.length) return {duplicate:true,status:existing.status,cjOrderId:existing.cj_order_id||null};

  let cjOrderId=claimed[0].cj_order_id, shipmentsId=claimed[0].cj_shipments_id, payId=claimed[0].cj_pay_id;
  try {
    if (!cjOrderId) {
      const created=await orderRequest("/shopping/order/createOrderV2",{method:"POST",body:createPayload});
      const data=created?.data||{};
      cjOrderId=String(data.orderId||"");
      if (!cjOrderId) throw new Error("cj_create_order_id_missing");
      await q("UPDATE cj_supplier_order_drafts SET cj_order_id=$1,cj_order_status='CREATED',cj_request_id=$2,status='cj_created',updated_at=now() WHERE id=$3",
        [cjOrderId,safeText(created.requestId,48),existing.id]);
      if (data.logisticsMiss===true) throw new Error("cj_logistics_missing_on_created_order");
    }
    if (!shipmentsId) {
      let added=null, addError=null, remoteAfterAdd=null;
      try {
        added=await orderRequest("/shopping/order/addCart",{method:"POST",body:{cjOrderIdList:[cjOrderId]}});
      } catch(error) {
        addError=error;
      }
      const addSuccessOrders=Array.isArray(added?.data?.addSuccessOrders)?added.data.addSuccessOrders.map(String):[];
      const addIntercepts=Array.isArray(added?.data?.interceptOrders)?added.data.interceptOrders:[];
      if (!addSuccessOrders.includes(String(cjOrderId))) {
        // CJ may have accepted addCart even when the response was lost. Read the
        // exact order state before deciding whether the next step is safe.
        remoteAfterAdd=await readCJOrderState({orderId:cjOrderId,orderNumber:order.order_number,readRequest:orderRequest});
        if (String(remoteAfterAdd.orderStatus||"").toUpperCase()!=="IN_CART") {
          if (addIntercepts.length) throw new Error("cj_add_cart_intercepted");
          if (addError) throw addError;
          throw new Error("cj_add_cart_not_confirmed");
        }
      } else if (added?.success!==true || Number(added?.code)!==200) {
        throw new Error("cj_add_cart_failed_"+safeText(added?.code||"unknown",24));
      }
      await q("UPDATE cj_supplier_order_drafts SET cj_order_status='IN_CART',status='cj_in_cart',cj_request_id=$1,updated_at=now() WHERE id=$2",
        [safeText(added?.requestId,48),existing.id]);

      let confirmed=null, confirmError=null;
      try {
        confirmed=await orderRequest("/shopping/order/addCartConfirm",{method:"POST",body:{cjOrderIdList:[cjOrderId]}});
      } catch(error) {
        confirmError=error;
      }
      const confirmData=confirmed?.data||{};
      if (confirmed?.success===true && Number(confirmed?.code)===200 &&
          Number(confirmData.result)===0 && String(confirmData.shipmentsId||"")) {
        shipmentsId=String(confirmData.shipmentsId);
      } else {
        // A lost confirmation response can still mean CJ moved the order to
        // UNPAID. CJ's detail response exposes cjOrderId as its parent payment ID.
        const remoteAfterConfirm=await readCJOrderState({orderId:cjOrderId,orderNumber:order.order_number,readRequest:orderRequest});
        if (String(remoteAfterConfirm.orderStatus||"").toUpperCase()==="UNPAID" &&
            String(remoteAfterConfirm.cjOrderId||"")) {
          shipmentsId=String(remoteAfterConfirm.cjOrderId);
        } else {
          if ([1,2].includes(Number(confirmData.result)) ||
              (Array.isArray(confirmData.interceptOrders)&&confirmData.interceptOrders.length)) {
            throw new Error("cj_cart_confirmation_intercepted");
          }
          if (confirmError) throw confirmError;
          throw new Error("cj_cart_confirmation_not_confirmed");
        }
      }
      await q("UPDATE cj_supplier_order_drafts SET cj_shipments_id=$1,cj_order_status='UNPAID',cj_request_id=$2,status='cj_in_cart',updated_at=now() WHERE id=$3",
        [shipmentsId,safeText(confirmed?.requestId,48),existing.id]);
    }
    const generated=await orderRequest("/shopping/order/saveGenerateParentOrder",{method:"POST",body:{shipmentOrderId:shipmentsId}});
    const payment=generated?.data||{};
    payId=String(payment.payId||"");
    if (generated?.success!==true || Number(payment.result)!==0 || !payId) {
      throw new Error("cj_manual_payment_generation_failed_"+safeText(payment.result??generated?.code??"unknown",24));
    }
    const amount=Number(payment.orderMoney);
    if (!Number.isFinite(amount)||amount<0) throw new Error("cj_payment_amount_invalid");
    const expiry=payment.payExpireTime?new Date(String(payment.payExpireTime).replace(" ","T")+"Z"):null;
    await q(
      "UPDATE cj_supplier_order_drafts SET status='awaiting_manual_payment',cj_order_status='UNPAID',cj_pay_id=$1,cj_payable_amount_usd=$2,"+
      "cj_payment_expires_at=$3,cj_request_id=$4,cj_submitted_at=COALESCE(cj_submitted_at,now()),cj_error_code=NULL,cj_error_message=NULL,updated_at=now() WHERE id=$5",
      [payId,amount,expiry&&Number.isFinite(expiry.getTime())?expiry.toISOString():null,safeText(generated.requestId,48),existing.id]);
    return {created:true,status:"awaiting_manual_payment",cjOrderId,shipmentsId,payId,amountUsd:amount};
  } catch(error) {
    const message=safeText(error?.message||"cj_submission_failed",180);
    await q(
      "UPDATE cj_supplier_order_drafts SET status='blocked',cj_order_id=COALESCE(cj_order_id,$1),cj_shipments_id=COALESCE(cj_shipments_id,$2),"+
      "cj_pay_id=COALESCE(cj_pay_id,$3),cj_error_code=$4,cj_error_message=$5,cj_last_attempt_at=now(),updated_at=now() WHERE id=$6",
      [cjOrderId||null,shipmentsId||null,payId||null,message.slice(0,64),message,existing.id]);
    throw error;
  }
}
module.exports={buildCreateOrderPayload,submitPaidOrderToCJ,safeText};
