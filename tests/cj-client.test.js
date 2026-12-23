"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {getAccessToken,cjRequest,cjOrderRequest,getAccountBalance,clearTokenCache}=require("../lib/cj/client");
const TOKEN_URL="https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken";
function response(payload,ok=true,status=200){return{ok,status,headers:{get:()=>null},json:async()=>payload};}
test("CJ access token requires a server-side API key",async()=>{
 clearTokenCache();
 await assert.rejects(()=>getAccessToken({env:{},fetchImpl:async()=>response({})}),/cj_api_key_missing/);
});
test("CJ access token is cached for the same API key",async()=>{
 clearTokenCache();let calls=0;
 const fetchImpl=async(url,options)=>{calls++;assert.equal(url,TOKEN_URL);assert.equal(options.method,"POST");assert.equal(JSON.parse(options.body).apiKey,"test-key");return response({success:true,data:{accessToken:"token-a",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});};
 assert.equal(await getAccessToken({env:{CJ_API_KEY:"test-key"},fetchImpl}),"token-a");
 assert.equal(await getAccessToken({env:{CJ_API_KEY:"test-key"},fetchImpl}),"token-a");
 assert.equal(calls,1);
});
test("CJ access token accepts documented code/result response without success flag",async()=>{
 clearTokenCache();
 const fetchImpl=async()=>response({code:200,result:true,data:{accessToken:"documented-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});
 assert.equal(await getAccessToken({env:{CJ_API_KEY:" test-key "},fetchImpl}),"documented-token");
});
test("CJ access token cache is scoped to the API key",async()=>{
 clearTokenCache();let calls=0;
 const fetchImpl=async(url,options)=>{calls++;const key=JSON.parse(options.body).apiKey;return response({success:true,data:{accessToken:"token-"+key,accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});};
 assert.equal(await getAccessToken({env:{CJ_API_KEY:"one"},fetchImpl}),"token-one");
 assert.equal(await getAccessToken({env:{CJ_API_KEY:"two"},fetchImpl}),"token-two");
 assert.equal(calls,2);
});
test("CJ request sends the server token, referer and JSON payload",async()=>{
 clearTokenCache();const calls=[];
 const fetchImpl=async(url,options)=>{calls.push({url,options});return calls.length===1?response({success:true,data:{accessToken:"secure-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}}):response({result:true,data:{ok:true}});};
 const result=await cjRequest("/product/query",{method:"POST",body:{pid:"1234567890123456789"},env:{CJ_API_KEY:"secret-key"},fetchImpl});
 assert.deepEqual(result.data,{ok:true});
 assert.equal(calls[1].options.headers["CJ-Access-Token"],"secure-token");
 assert.equal(calls[1].options.headers.Referer,"https://shopnexsora.store/");
 assert.equal(JSON.parse(calls[1].options.body).pid,"1234567890123456789");
});
test("CJ API failures are normalized instead of exposing provider payloads",async()=>{
 clearTokenCache();
 const fetchImpl=async()=>response({success:false,message:"private provider detail"});
 await assert.rejects(()=>getAccessToken({env:{CJ_API_KEY:"test-key"},fetchImpl}),/cj_authentication_failed/);
});
test("CJ account balance is parsed as read-only USD values",async()=>{
 clearTokenCache();let calls=0;
 const fetchImpl=async()=>{calls++;return calls===1?response({success:true,data:{accessToken:"balance-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}}):response({result:true,data:{amount:"12.34",noWithdrawalAmount:"1.25",freezeAmount:"0.50"}});};
 const balance=await getAccountBalance({env:{CJ_API_KEY:"balance-key"},fetchImpl});
 assert.deepEqual(balance,{amountUsd:12.34,bonusUsd:1.25,frozenUsd:0.5});
});

test("CJ API retries transient server errors and succeeds within the bounded retry budget",async()=>{
 clearTokenCache();let calls=0;
 const fetchImpl=async(url)=>{
  calls++;
  if(calls===1)return response({success:true,data:{accessToken:"retry-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});
  if(calls===2)return response({success:false,message:"temporary"},false,503);
  return response({result:true,data:{ok:true}});
 };
 const result=await cjRequest("/product/query",{env:{CJ_API_KEY:"retry-key"},fetchImpl});
 assert.deepEqual(result.data,{ok:true});
 assert.equal(calls,3);
});
test("CJ API does not retry non-transient provider rejections",async()=>{
 clearTokenCache();let calls=0;
 const fetchImpl=async()=>{
  calls++;
  return calls===1
   ? response({success:true,data:{accessToken:"no-retry-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}})
   : response({result:false,code:400,message:"invalid request"},false,400);
 };
 await assert.rejects(()=>cjRequest("/product/query",{env:{CJ_API_KEY:"no-retry-key"},fetchImpl}),/cj_api_request_failed/);
 assert.equal(calls,2);
});


test("CJ order-style POSTs can disable transient retries to prevent duplicate external mutations",async()=>{
 clearTokenCache();let calls=0;
 const fetchImpl=async()=>{calls++;return calls===1
  ? response({success:true,data:{accessToken:"mutation-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}})
  : response({success:false,message:"ambiguous upstream result"},false,503);};
 await assert.rejects(()=>cjRequest("/shopping/order/createOrderV2",{method:"POST",body:{orderNumber:"NXS-TEST"},retryTransient:false,env:{CJ_API_KEY:"mutation-key"},fetchImpl}),/cj_api_request_failed/);
 assert.equal(calls,2);
});

test("dedicated CJ order client never replays an ambiguous supplier-order POST",async()=>{
 clearTokenCache();let calls=0;
 const prior=process.env.CJ_ORDER_API_KEY;
 process.env.CJ_ORDER_API_KEY="test-order-key";
 const fetchImpl=async()=>{
  calls++;
  if(calls===1)return response({success:true,data:{accessToken:"order-mutation-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});
  return response({success:false,message:"ambiguous upstream result"},false,503);
 };
 try {
  await assert.rejects(()=>cjOrderRequest("/shopping/order/createOrderV2",{method:"POST",body:{orderNumber:"NXS-TEST"},fetchImpl}),/cj_api_request_failed/);
  assert.equal(calls,2);
 } finally {
  if(prior===undefined) delete process.env.CJ_ORDER_API_KEY;
  else process.env.CJ_ORDER_API_KEY=prior;
  clearTokenCache();
 }
});
