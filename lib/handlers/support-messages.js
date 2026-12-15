"use strict";
const {database,setSecurityHeaders,rejectMethod,sameOrigin}=require("../admin-auth");
const {clientIp}=require("../admin-rate-limit");
const {validateSupportSubmission}=require("../support-validation");
const {consumeSupportLimit}=require("../support-rate-limit");
function clean(v,max=200){return typeof v==="string"?v.trim().slice(0,max):"";}
module.exports=async(req,res)=>{
 setSecurityHeaders(res);
 if(req.method!=="POST")return rejectMethod(res,["POST"]);
 if(!sameOrigin(req))return res.status(403).json({ok:false,error:"origin_rejected"});
 const body=req.body||{};
 if(clean(body.website))return res.status(200).json({ok:true,received:true});
 const validated=validateSupportSubmission(body);
 if(!validated.ok)return res.status(400).json({ok:false,error:validated.error});
 try{
  const sql=database(),{name,email,subject,message}=validated.value,ip=clientIp(req);
  const emailAllowed=await consumeSupportLimit(sql,"support-email|"+email,3);
  const ipAllowed=await consumeSupportLimit(sql,"support-ip|"+ip,10);
  if(!emailAllowed||!ipAllowed){res.setHeader("Retry-After","3600");return res.status(429).json({ok:false,error:"support_rate_limited"});}
  const rows=await sql`
   WITH new_thread AS (
    INSERT INTO support_threads(customer_email,customer_name,subject,source)
    VALUES(${email},${name},${subject},'web') RETURNING id
   )
   INSERT INTO support_messages(thread_id,direction,body)
   SELECT id,'inbound',${message} FROM new_thread
   RETURNING thread_id
  `;
  if(!rows.length)return res.status(503).json({ok:false,error:"support_message_not_saved"});
  return res.status(201).json({ok:true,received:true});
 }catch(_error){return res.status(503).json({ok:false,error:"support_messages_unavailable"});}
};
