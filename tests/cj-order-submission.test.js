"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {buildCreateOrderPayload}=require("../lib/cj/order-submission");
const order={order_number:"NXS-20261221-0001",customer_name:"Buyer",customer_email:"buyer@example.com",customer_phone:"+15551234567",
 shipping_address:{line1:"10 Main Street",line2:"Unit 2",city:"Boston",state:"MA",postalCode:"02110",countryCode:"US",countryName:"United States"}};
const item={order_item_id:"item-1",supplier_variant_id:"1747511502350852096",supplier_variant_sku:"CJJT171419111KP",quantity:2};
const freight={logistics_name:"CJPacket",origin_country:"CN"};
test("CJ payload preserves exact mapped variant and quantity",()=>{
 const p=buildCreateOrderPayload({order,items:[item],freight});
 assert.equal(p.products[0].vid,item.supplier_variant_id);
 assert.equal(p.products[0].sku,item.supplier_variant_sku);
 assert.equal(p.products[0].quantity,2);
 assert.equal(p.orderNumber,order.order_number);
});
test("CJ order is created unpaid and never requests account-balance payment",()=>{
 const p=buildCreateOrderPayload({order,items:[item],freight});
 assert.equal(p.payType,3); assert.equal(p.shopLogisticsType,2); assert.equal(p.orderFlow,1);
 assert.equal("payId" in p,false);
});
test("invalid exact variant is rejected without substitution",()=>{
 assert.throws(()=>buildCreateOrderPayload({order,items:[{...item,supplier_variant_id:"wrong"}],freight}),/cj_exact_variant_reference_invalid/);
});
test("missing freight method blocks order submission",()=>{
 assert.throws(()=>buildCreateOrderPayload({order,items:[item],freight:{...freight,logistics_name:""}}),/cj_logistics_name_missing/);
});

const fs=require("node:fs");
const path=require("node:path");
const submissionSource=fs.readFileSync(path.join(__dirname,"../lib/cj/order-submission.js"),"utf8");
test("blocked and cart-confirmation-uncertain CJ submissions cannot be replayed automatically",()=>{
 assert.match(submissionSource,/status IN \('pending_review','cj_created'\)/);
 assert.doesNotMatch(submissionSource,/status IN \([^)]*'blocked'/);
 assert.doesNotMatch(submissionSource,/status IN \([^)]*'cj_in_cart'/);
});

test("stale submitting CJ mutations require reconciliation and cannot be reclaimed",()=>{
 assert.match(submissionSource,/if \(existing\.status==="submitting"\) \{[\s\S]*status:"manual_review_required"/);
 assert.doesNotMatch(submissionSource,/cj_last_attempt_at<now\(\)-interval '5 minutes'/);
});

test("a first-time paid order draft starts eligible for a single atomic submission claim",()=>{
 assert.match(submissionSource,/VALUES\(\$1,\$2,\$3,\$4::jsonb,'pending_review',NULL\) ON CONFLICT\(order_id\) DO NOTHING/);
 assert.match(submissionSource,/WHERE id=\$2 AND status IN \('pending_review','cj_created'\)/);
});

test("supplier submission checks CJ addSuccessOrders and reconciles missing add-cart acknowledgements",()=>{
 assert.match(submissionSource,/addSuccessOrders/);
 assert.match(submissionSource,/readCJOrderState\(\{orderId:cjOrderId,orderNumber:order\.order_number,readRequest:orderRequest\}\)/);
 assert.match(submissionSource,/cj_add_cart_not_confirmed/);
});

test("supplier submission recovers a lost cart-confirm response only from verified UNPAID order detail",()=>{
 assert.match(submissionSource,/remoteAfterConfirm\.orderStatus\|\|""\)\.toUpperCase\(\)==="UNPAID"/);
 assert.match(submissionSource,/remoteAfterConfirm\.cjOrderId/);
 assert.match(submissionSource,/cj_cart_confirmation_not_confirmed/);
});

test("CJ sandbox mode is explicit and cannot be enabled in Production",()=>{
 const previous={sandbox:process.env.CJ_ORDER_SANDBOX,vercel:process.env.VERCEL_ENV,gate:process.env.NEXSORA_ORDER_CREATION_READY};
 try{
  process.env.CJ_ORDER_SANDBOX="true";
  process.env.VERCEL_ENV="preview";
  process.env.NEXSORA_ORDER_CREATION_READY="true";
  const p=buildCreateOrderPayload({order,items:[item],freight});
  assert.equal(p.isSandbox,1);
  process.env.VERCEL_ENV="production";
  assert.throws(()=>buildCreateOrderPayload({order,items:[item],freight}),/cj_sandbox_forbidden_in_production/);
 }finally{
  if(previous.sandbox===undefined)delete process.env.CJ_ORDER_SANDBOX;else process.env.CJ_ORDER_SANDBOX=previous.sandbox;
  if(previous.vercel===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous.vercel;
  if(previous.gate===undefined)delete process.env.NEXSORA_ORDER_CREATION_READY;else process.env.NEXSORA_ORDER_CREATION_READY=previous.gate;
 }
});

test("Preview order creation cannot submit a real CJ order when sandbox mode is absent",()=>{
 const previous={sandbox:process.env.CJ_ORDER_SANDBOX,vercel:process.env.VERCEL_ENV,gate:process.env.NEXSORA_ORDER_CREATION_READY};
 try{
  delete process.env.CJ_ORDER_SANDBOX;
  process.env.VERCEL_ENV="preview";
  process.env.NEXSORA_ORDER_CREATION_READY="true";
  assert.throws(()=>buildCreateOrderPayload({order,items:[item],freight}),/cj_preview_sandbox_required/);
 }finally{
  if(previous.sandbox===undefined)delete process.env.CJ_ORDER_SANDBOX;else process.env.CJ_ORDER_SANDBOX=previous.sandbox;
  if(previous.vercel===undefined)delete process.env.VERCEL_ENV;else process.env.VERCEL_ENV=previous.vercel;
  if(previous.gate===undefined)delete process.env.NEXSORA_ORDER_CREATION_READY;else process.env.NEXSORA_ORDER_CREATION_READY=previous.gate;
 }
});
