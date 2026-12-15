"use strict";
const {setSecurityHeaders,rejectMethod,requireAdmin,database,text}=require("../../admin-products");
const {validateSupportReply,isSupportStatus}=require("../../support-validation");
const {updateSupportThreadStatus,saveSupportReplyDraft,markSupportReplySent}=require("../../support-inbox-repository");
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
module.exports=async(req,res)=>{
 setSecurityHeaders(res);
 if(!["GET","PATCH"].includes(req.method))return rejectMethod(res,["GET","PATCH"]);
 try{
  const admin=await requireAdmin(req,res,req.method==="PATCH");if(!admin)return;
  const sql=database();
  if(req.method==="GET"){
   const threadId=text(req.query?.threadId,36);
   if(threadId){
    if(!UUID.test(threadId))return res.status(400).json({ok:false,error:"invalid_thread_id"});
    const threads=await sql`SELECT id,customer_email,customer_name,subject,status::text AS status,source,created_at,updated_at FROM support_threads WHERE id=${threadId} LIMIT 1`;
    if(!threads.length)return res.status(404).json({ok:false,error:"support_thread_not_found"});
    const messages=await sql`SELECT id,direction::text AS direction,body,external_message_id,sent_at,created_at FROM support_messages WHERE thread_id=${threadId} ORDER BY created_at ASC`;
    return res.status(200).json({ok:true,thread:threads[0],messages});
   }
   const status=text(req.query?.status||"all",20),q=text(req.query?.q,120),like="%"+q+"%";
   if(!["all","open","waiting","closed"].includes(status))return res.status(400).json({ok:false,error:"invalid_support_status"});
   const threads=await sql`
    SELECT t.id,t.customer_email,t.customer_name,t.subject,t.status::text AS status,t.source,t.created_at,t.updated_at,
     (SELECT m.body FROM support_messages m WHERE m.thread_id=t.id ORDER BY m.created_at DESC LIMIT 1) AS last_message,
     (SELECT m.direction::text FROM support_messages m WHERE m.thread_id=t.id ORDER BY m.created_at DESC LIMIT 1) AS last_direction,
     (SELECT count(*)::int FROM support_messages m WHERE m.thread_id=t.id) AS message_count
    FROM support_threads t
    WHERE (${status}='all' OR t.status::text=${status})
     AND (${q}='' OR t.customer_email ILIKE ${like} OR COALESCE(t.customer_name,'') ILIKE ${like} OR t.subject ILIKE ${like})
    ORDER BY t.updated_at DESC LIMIT 100`;
   return res.status(200).json({ok:true,threads});
  }
  const body=req.body||{},threadId=text(body.threadId,36);
  if(!UUID.test(threadId))return res.status(400).json({ok:false,error:"invalid_thread_id"});
  if(body.action==="status"){
   const status=text(body.status,20);
   if(!isSupportStatus(status))return res.status(400).json({ok:false,error:"invalid_support_status"});
   const thread=await updateSupportThreadStatus({sql,adminId:admin.id,threadId,status});
   if(!thread)return res.status(404).json({ok:false,error:"support_thread_not_found"});
   return res.status(200).json({ok:true,thread});
  }
  if(body.action==="reply"){
   const checked=validateSupportReply({message:body.message});
   if(!checked.ok)return res.status(400).json({ok:false,error:checked.error});
   const message=await saveSupportReplyDraft({sql,adminId:admin.id,threadId,message:checked.value.message});
   if(!message)return res.status(404).json({ok:false,error:"support_thread_not_found"});
   return res.status(201).json({ok:true,message,delivery:"manual_email_required"});
  }
  if(body.action==="mark_sent"){
   const messageId=text(body.messageId,36);
   if(!UUID.test(messageId))return res.status(400).json({ok:false,error:"invalid_message_id"});
   const message=await markSupportReplySent({sql,adminId:admin.id,threadId,messageId});
   if(!message)return res.status(409).json({ok:false,error:"support_reply_not_pending"});
   return res.status(200).json({ok:true,message});
  }
  return res.status(400).json({ok:false,error:"invalid_support_action"});
 }catch(_error){return res.status(503).json({ok:false,error:"support_inbox_unavailable"});}
};
