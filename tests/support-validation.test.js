"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {validateSupportSubmission,validateSupportReply,isSupportStatus}=require("../lib/support-validation");
test("support submission trims fields and normalizes email",()=>{
 const result=validateSupportSubmission({name:"  NEXSORA Customer ",email:" CUSTOMER@EXAMPLE.COM ",subject:" Delivery question ",message:"  I need an update about my order delivery.  "});
 assert.equal(result.ok,true);
 assert.deepEqual(result.value,{name:"NEXSORA Customer",email:"customer@example.com",subject:"Delivery question",message:"I need an update about my order delivery."});
});
test("support submission rejects malformed and oversized fields",()=>{
 assert.equal(validateSupportSubmission({}).ok,false);
 assert.equal(validateSupportSubmission({name:"A",email:"bad",subject:"Help",message:"Too short"}).ok,false);
 assert.equal(validateSupportSubmission({name:"Customer",email:"customer@example.com",subject:"A".repeat(121),message:"A".repeat(20)}).ok,false);
 assert.equal(validateSupportSubmission({name:"Customer",email:"customer@example.com",subject:"Delivery",message:"A".repeat(4001)}).ok,false);
});
test("support reply requires a message within the limit",()=>{
 assert.equal(validateSupportReply({message:"  "}).ok,false);
 assert.equal(validateSupportReply({message:"Thank you for contacting us."}).ok,true);
 assert.equal(validateSupportReply({message:"x".repeat(4001)}).ok,false);
});
test("support status accepts only persisted enum values",()=>{
 assert.equal(isSupportStatus("open"),true);assert.equal(isSupportStatus("waiting"),true);assert.equal(isSupportStatus("closed"),true);assert.equal(isSupportStatus("pending"),false);
});

test("support inbox writes action and audit record in one database statement", async () => {
 const {updateSupportThreadStatus,saveSupportReplyDraft,markSupportReplySent}=require("../lib/support-inbox-repository");
 const calls=[];
 const sql=async (strings,...values)=>{calls.push({query:strings.join("?"),values});return [{id:"row-1",sent_at:"2026-01-01T00:00:00Z",status:"waiting"}];};
 await updateSupportThreadStatus({sql,adminId:"admin-1",threadId:"thread-1",status:"waiting"});
 await saveSupportReplyDraft({sql,adminId:"admin-1",threadId:"thread-1",message:"We are checking your delivery update."});
 await markSupportReplySent({sql,adminId:"admin-1",threadId:"thread-1",messageId:"message-1"});
 assert.equal(calls.length,3);
 for(const call of calls){
  assert.match(call.query,/WITH/);
  assert.match(call.query,/INSERT INTO audit_events/);
  assert.match(call.query,/JOIN audited ON true/);
  assert.ok(call.values.includes("admin-1"));
 }
 assert.match(calls[1].query,/target_thread AS MATERIALIZED/);
 assert.match(calls[1].query,/jsonb_build_object\(.message_id., inserted\.id\)/);
 assert.match(calls[2].query,/sent_at IS NULL/);
});
test("support inbox repository returns null when no action row was committed", async () => {
 const {saveSupportReplyDraft}=require("../lib/support-inbox-repository");
 const result=await saveSupportReplyDraft({sql:async()=>[],adminId:"admin-1",threadId:"missing-thread",message:"We are checking your delivery update."});
 assert.equal(result,null);
});
