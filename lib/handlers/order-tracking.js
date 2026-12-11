"use strict";
const {setSecurityHeaders,rejectMethod,sameOrigin,database}=require("../admin-auth");
const {clientIp,consumeLimit}=require("../admin-rate-limit");
const {normalizeTrackingLookup,toCustomerTrackingPayload}=require("../order-tracking");
module.exports=async(req,res)=>{
 setSecurityHeaders(res);
 if(req.method!=="POST")return rejectMethod(res,["POST"]);
 if(!sameOrigin(req))return res.status(403).json({ok:false,error:"origin_rejected"});
 let lookup;try{lookup=normalizeTrackingLookup(req.body||{});}catch{return res.status(400).json({ok:false,error:"tracking_details_invalid"});}
 try{
  const sql=database();
  const ipAllowed=await consumeLimit(sql,"order-tracking-ip|"+clientIp(req),20,3600);
  const lookupAllowed=await consumeLimit(sql,"order-tracking-lookup|"+lookup.orderNumber+"|"+lookup.email,5,3600);
  if(!ipAllowed||!lookupAllowed){res.setHeader("Retry-After","3600");return res.status(429).json({ok:false,error:"tracking_rate_limited"});}
  const rows=await sql`
   SELECT o.order_number,o.status::text AS status,o.created_at,o.updated_at,o.fulfillment_carrier,o.tracking_number,o.tracking_url,o.shipped_at,o.delivered_at,
    COALESCE(json_agg(json_build_object('name',oi.product_name_snapshot,'quantity',oi.quantity) ORDER BY oi.id) FILTER(WHERE oi.id IS NOT NULL),'[]'::json) AS items
   FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id
   WHERE UPPER(o.order_number)=${lookup.orderNumber} AND LOWER(o.customer_email)=${lookup.email} AND o.payment_verified_at IS NOT NULL
   GROUP BY o.id LIMIT 1
  `;
  if(!rows.length)return res.status(404).json({ok:false,error:"tracking_order_not_found"});
  return res.status(200).json({ok:true,order:toCustomerTrackingPayload(rows[0])});
 }catch{return res.status(503).json({ok:false,error:"tracking_temporarily_unavailable"});}
};
"use strict";
const {setSecurityHeaders,rejectMethod,sameOrigin,database}=require("../admin-auth");
const {clientIp,consumeLimit}=require("../admin-rate-limit");
const {normalizeTrackingLookup,toCustomerTrackingPayload}=require("../order-tracking");
module.exports=async(req,res)=>{
 setSecurityHeaders(res);
 if(req.method!=="POST")return rejectMethod(res,["POST"]);
 if(!sameOrigin(req))return res.status(403).json({ok:false,error:"origin_rejected"});
 let lookup;try{lookup=normalizeTrackingLookup(req.body||{});}catch{return res.status(400).json({ok:false,error:"tracking_details_invalid"});}
 try{
  const sql=database();
  const ipAllowed=await consumeLimit(sql,"order-tracking-ip|"+clientIp(req),20,3600);
  const lookupAllowed=await consumeLimit(sql,"order-tracking-lookup|"+lookup.orderNumber+"|"+lookup.email,5,3600);
  if(!ipAllowed||!lookupAllowed){res.setHeader("Retry-After","3600");return res.status(429).json({ok:false,error:"tracking_rate_limited"});}
  const rows=await sql`
   SELECT o.order_number,o.status::text AS status,o.created_at,o.updated_at,o.fulfillment_carrier,o.tracking_number,o.tracking_url,o.shipped_at,o.delivered_at,
    COALESCE(json_agg(json_build_object('name',oi.product_name_snapshot,'quantity',oi.quantity) ORDER BY oi.id) FILTER(WHERE oi.id IS NOT NULL),'[]'::json) AS items
   FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id
   WHERE UPPER(o.order_number)=${lookup.orderNumber} AND LOWER(o.customer_email)=${lookup.email} AND o.payment_verified_at IS NOT NULL
   GROUP BY o.id LIMIT 1
  `;
  if(!rows.length)return res.status(404).json({ok:false,error:"tracking_order_not_found"});
  return res.status(200).json({ok:true,order:toCustomerTrackingPayload(rows[0])});
 }catch{return res.status(503).json({ok:false,error:"tracking_temporarily_unavailable"});}
};
"use strict";
const {setSecurityHeaders,rejectMethod,sameOrigin,database}=require("../admin-auth");const {clientIp,consumeLimit}=require("../admin-rate-limit");const {normalizeTrackingLookup,toCustomerTrackingPayload}=require("../order-tracking");
module.exports=async(req,res)=>{setSecurityHeaders(res);if(req.method!=="POST")return rejectMethod(res,["POST"]);if(!sameOrigin(req))return res.status(403).json({ok:false,error:"origin_rejected"});let lookup;try{lookup=normalizeTrackingLookup(req.body||{});}catch{return res.status(400).json({ok:false,error:"tracking_details_invalid"});}try{const sql=database(),ipAllowed=await consumeLimit(sql,"order-tracking-ip|"+clientIp(req),20,3600),lookupAllowed=await consumeLimit(sql,"order-tracking-lookup|"+lookup.orderNumber+"|"+lookup.email,5,3600);if(!ipAllowed||!lookupAllowed){res.setHeader("Retry-After","3600");return res.status(429).json({ok:false,error:"tracking_rate_limited"});}const rows=await sql`SELECT o.order_number,o.status::text AS status,o.created_at,o.updated_at,o.fulfillment_carrier,o.tracking_number,o.tracking_url,o.shipped_at,o.delivered_at,COALESCE(json_agg(json_build_object('name',oi.product_name_snapshot,'quantity',oi.quantity) ORDER BY oi.id) FILTER(WHERE oi.id IS NOT NULL),'[]'::json) AS items FROM orders o LEFT JOIN order_items oi ON oi.order_id=o.id WHERE UPPER(o.order_number)=${lookup.orderNumber} AND LOWER(o.customer_email)=${lookup.email} AND o.payment_verified_at IS NOT NULL GROUP BY o.id LIMIT 1`;
 if(!rows.length)return res.status(404).json({ok:false,error:"tracking_order_not_found"});return res.status(200).json({ok:true,order:toCustomerTrackingPayload(rows[0])});}catch{return res.status(503).json({ok:false,error:"tracking_temporarily_unavailable"});}};
