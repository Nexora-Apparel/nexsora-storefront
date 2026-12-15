"use strict";
const {setSecurityHeaders,rejectMethod,requireAdmin,database}=require("../../admin-products");
module.exports=async(req,res)=>{
 setSecurityHeaders(res);
 if(req.method!=="GET")return rejectMethod(res,["GET"]);
 try{
  const admin=await requireAdmin(req,res,false);if(!admin)return;
  const sql=database();
  const rows=await sql`
   SELECT
    (SELECT count(*)::int FROM products WHERE publish_status='published') AS live_products,
    (SELECT count(*)::int FROM orders WHERE payment_verified_at IS NOT NULL AND status::text IN ('paid','processing','shipped','delivered')) AS verified_orders,
    (SELECT count(*)::int FROM orders WHERE payment_verified_at IS NOT NULL AND status::text='paid') AS orders_awaiting_fulfilment,
    (SELECT count(*)::int FROM reviews WHERE status::text IN ('pending','flagged')) AS reviews_to_answer,
    (SELECT count(*)::int FROM support_threads WHERE status::text IN ('open','waiting')) AS customer_messages`;
  return res.status(200).json({ok:true,overview:rows[0]||{}});
 }catch(_error){return res.status(503).json({ok:false,error:"overview_unavailable"});}
};
