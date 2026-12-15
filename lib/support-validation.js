"use strict";
const EMAIL=/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
const STATUSES=new Set(["open","waiting","closed"]);
function value(v){return typeof v==="string"?v.trim():"";}
function validateSupportSubmission(input={}){const name=value(input.name),email=value(input.email).toLowerCase(),subject=value(input.subject),message=value(input.message);if(name.length<2||name.length>80||email.length>254||!EMAIL.test(email)||subject.length<5||subject.length>120||message.length<20||message.length>4000)return{ok:false,error:"invalid_support_message"};return{ok:true,value:{name,email,subject,message}};}
function validateSupportReply(input={}){const message=value(input.message);return message.length<2||message.length>4000?{ok:false,error:"invalid_support_reply"}:{ok:true,value:{message}};}
function isSupportStatus(status){return STATUSES.has(String(status||""));}
module.exports={validateSupportSubmission,validateSupportReply,isSupportStatus};
