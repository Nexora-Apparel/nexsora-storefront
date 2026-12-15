"use strict";
const {createHash}=require("node:crypto");
const {database,setSecurityHeaders,rejectMethod,sameOrigin}=require("../admin-auth");
const {clientIp}=require("../admin-rate-limit");
const {validateSupportSubmission}=require("../support-validation");
function clean(v,max=200){return typeof v==="string"?v.trim().slice(0,max):"";}
function hash(v){return createHash("sha256").update(String(v)).digest("hex");}
async function consumeLimit(sql,key,limit){const rows=await sql`
INSERT INTO review_submission_limits(key_hash,window_started_at,attempts,updated_at)
VALUES(${hash(key)},now(),1,now())
ON CONFLICT(key_hash) DO UPDATE SET
 attempts=CASE WHEN review_submission_limits.window_started_at<now()-interval '1 hour' THEN 1 ELSE review_submission_limits.attempts+1 END,
 window_started_at=CASE WHEN review_submission_limits.window_started_at<now()-interval '1 hour' THEN now() ELSE review_submission_limits.window_started_at END,
 updated_at=now()
RETURNING attempts`;return Number(rows[0]?.attempts||0)<=limit;}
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
  const emailAllowed=await consumeLimit(sql,"support-email|"+email,3);
  const ipAllowed=await consumeLimit(sql,"support-ip|"+ip,10);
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
