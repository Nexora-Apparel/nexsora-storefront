"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {normalizeTrackingLookup,toCustomerTrackingPayload}=require("../lib/order-tracking");
test("tracking lookup normalizes order number and email",()=>{assert.deepEqual(normalizeTrackingLookup({orderNumber:" nx-10482 ",email:" Buyer@Example.com "}),{orderNumber:"NX-10482",email:"buyer@example.com"});});
test("tracking lookup rejects malformed order numbers and emails",()=>{for(const input of [{orderNumber:"NX",email:"buyer@example.com"},{orderNumber:"NX-10482",email:"not-an-email"},{orderNumber:"NX-10482",email:"x".repeat(255)+"@example.com"}])assert.throws(()=>normalizeTrackingLookup(input),/invalid_tracking_lookup/);});
test("customer tracking payload contains only safe customer-facing fields",()=>{
 const payload=toCustomerTrackingPayload({order_number:"NX-10482",status:"shipped",created_at:"2026-12-10T10:00:00Z",updated_at:"2026-12-11T10:00:00Z",fulfillment_carrier:"Carrier",tracking_number:"TRK-123",tracking_url:"https://carrier.example/track/TRK-123",shipped_at:"2026-12-11T09:00:00Z",delivered_at:null,customer_email:"private@example.com",customer_phone:"+2348000000000",shipping_address:{line1:"Private address"},supplier_order_reference:"SUP-SECRET",fulfillment_notes:"Internal note",items:[{name:"Portable Blender",quantity:1,unitPriceUsdCents:5000}]});
 assert.deepEqual(Object.keys(payload).sort(),["carrier","createdAt","deliveredAt","items","orderNumber","shippedAt","status","trackingNumber","trackingUrl","updatedAt"].sort());
 assert.equal(payload.orderNumber,"NX-10482");assert.equal(payload.items[0].name,"Portable Blender");assert.equal(payload.items[0].quantity,1);
 assert.equal("customer_email" in payload,false);assert.equal("supplier_order_reference" in payload,false);assert.equal("fulfillment_notes" in payload,false);
});
test("customer tracking payload rejects non-HTTPS carrier URLs",()=>{assert.equal(toCustomerTrackingPayload({order_number:"NX-1",status:"processing",tracking_url:"javascript:alert(1)"}).trackingUrl,null);});
test("customer tracking payload rejects unsupported order states",()=>{assert.throws(()=>toCustomerTrackingPayload({order_number:"NX-1",status:"pending"}),/invalid_tracking_status/);});
