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
test("CJ read-only requests can authenticate with the existing order API key when the catalogue key is absent",async()=>{
 clearTokenCache();
 const fetchImpl=async(url,options)=>{
  assert.equal(url,TOKEN_URL);
  assert.equal(JSON.parse(options.body).apiKey,"existing-order-key");
  return response({success:true,data:{accessToken:"order-key-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});
 };
 assert.equal(await getAccessToken({env:{CJ_ORDER_API_KEY:"existing-order-key"},fetchImpl}),"order-key-token");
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

test("CJ order client reuses the catalogue API key when no separate order key is configured",async()=>{
 clearTokenCache();
 const previousOrderKey=process.env.CJ_ORDER_API_KEY;
 const previousApiKey=process.env.CJ_API_KEY;
 delete process.env.CJ_ORDER_API_KEY;
 process.env.CJ_API_KEY="shared-catalogue-key";
 let calls=0;
 const fetchImpl=async(url,options)=>{
  calls++;
  if(calls===1){
   assert.equal(url,TOKEN_URL);
   assert.equal(JSON.parse(options.body).apiKey,"shared-catalogue-key");
   return response({success:true,data:{accessToken:"shared-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});
  }
  assert.match(url,/\/shopping\/order\//);
  assert.equal(options.headers["CJ-Access-Token"],"shared-token");
  return response({success:true,data:{created:true}});
 };
 try {
  const result=await cjOrderRequest("/shopping/order/createOrderV2",{method:"POST",body:{orderNumber:"NXS-TEST"},fetchImpl});
  assert.equal(result.data.created,true);
  assert.equal(calls,2);
 } finally {
  if(previousOrderKey===undefined) delete process.env.CJ_ORDER_API_KEY; else process.env.CJ_ORDER_API_KEY=previousOrderKey;
  if(previousApiKey===undefined) delete process.env.CJ_API_KEY; else process.env.CJ_API_KEY=previousApiKey;
  clearTokenCache();
 }
});
