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
