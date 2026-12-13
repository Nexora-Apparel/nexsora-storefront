"use strict";
function normalizeTrackingLookup(input) {
  const orderNumber = String(input?.orderNumber || "").trim().toUpperCase();
  const email = String(input?.email || "").trim().toLowerCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(orderNumber) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_tracking_lookup");
  return { orderNumber, email };
}
function toCustomerTrackingPayload(order) {
  const status = String(order?.status || "");
  if (!new Set(["paid","processing","shipped","delivered","cancelled","refunded"]).has(status)) throw new Error("invalid_tracking_status");
  const trackingUrl = /^https:\/\//i.test(String(order.tracking_url || "")) ? String(order.tracking_url).slice(0,1000) : null;
  const items = Array.isArray(order.items) ? order.items.map(item => ({name:String(item.name||"").slice(0,180),quantity:Number(item.quantity||0)})).filter(item => item.name && Number.isInteger(item.quantity) && item.quantity>0) : [];
  return {orderNumber:String(order.order_number||""),status,createdAt:order.created_at||null,updatedAt:order.updated_at||null,carrier:order.fulfillment_carrier?String(order.fulfillment_carrier).slice(0,100):null,trackingNumber:order.tracking_number?String(order.tracking_number).slice(0,160):null,trackingUrl,shippedAt:order.shipped_at||null,deliveredAt:order.delivered_at||null,items};
}
module.exports={normalizeTrackingLookup,toCustomerTrackingPayload};
"use strict";
function normalizeTrackingLookup(input) {
  const orderNumber = String(input?.orderNumber || "").trim().toUpperCase();
  const email = String(input?.email || "").trim().toLowerCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(orderNumber) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_tracking_lookup");
  return { orderNumber, email };
}
function toCustomerTrackingPayload(order) {
  const status = String(order?.status || "");
  if (!new Set(["paid","processing","shipped","delivered","cancelled","refunded"]).has(status)) throw new Error("invalid_tracking_status");
  const trackingUrl = /^https:\/\//i.test(String(order.tracking_url || "")) ? String(order.tracking_url).slice(0,1000) : null;
  const items = Array.isArray(order.items) ? order.items.map(item => ({name:String(item.name||"").slice(0,180),quantity:Number(item.quantity||0)})).filter(item => item.name && Number.isInteger(item.quantity) && item.quantity>0) : [];
  return {orderNumber:String(order.order_number||""),status,createdAt:order.created_at||null,updatedAt:order.updated_at||null,carrier:order.fulfillment_carrier?String(order.fulfillment_carrier).slice(0,100):null,trackingNumber:order.tracking_number?String(order.tracking_number).slice(0,160):null,trackingUrl,shippedAt:order.shipped_at||null,deliveredAt:order.delivered_at||null,items};
}
module.exports={normalizeTrackingLookup,toCustomerTrackingPayload};
"use strict";
function normalizeTrackingLookup(input) {
  const orderNumber = String(input?.orderNumber || "").trim().toUpperCase();
  const email = String(input?.email || "").trim().toLowerCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(orderNumber) || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("invalid_tracking_lookup");
  return { orderNumber, email };
}
function toCustomerTrackingPayload(order) {
  const status = String(order?.status || "");
  if (!new Set(["paid","processing","shipped","delivered","cancelled","refunded"]).has(status)) throw new Error("invalid_tracking_status");
  const trackingUrl = /^https:\/\//i.test(String(order.tracking_url || "")) ? String(order.tracking_url).slice(0,1000) : null;
  const items = Array.isArray(order.items) ? order.items.map(item => ({name:String(item.name||"").slice(0,180),quantity:Number(item.quantity||0)})).filter(item => item.name && Number.isInteger(item.quantity) && item.quantity>0) : [];
  return {orderNumber:String(order.order_number||""),status,createdAt:order.created_at||null,updatedAt:order.updated_at||null,carrier:order.fulfillment_carrier?String(order.fulfillment_carrier).slice(0,100):null,trackingNumber:order.tracking_number?String(order.tracking_number).slice(0,160):null,trackingUrl,shippedAt:order.shipped_at||null,deliveredAt:order.delivered_at||null,items};
}
module.exports={normalizeTrackingLookup,toCustomerTrackingPayload};
