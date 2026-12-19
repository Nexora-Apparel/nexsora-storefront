"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {getAccessToken,cjRequest,getAccountBalance,clearTokenCache}=require("../lib/cj/client");
const TOKEN_URL="https://developers.cjdropshipping.com/api2.0/v1/authentication/getAccessToken";
function response(payload,ok=true){return{ok,json:async()=>payload};}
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
 const result=await cjRequest("/product/query",{method:"POST",body:{pid:"1234567890123456789"},env:{CJ_API_KEY:"secret-key"},fetchImpl,rateGate:async()=>{}});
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
 const balance=await getAccountBalance({env:{CJ_API_KEY:"balance-key"},fetchImpl,rateGate:async()=>{}});
 assert.deepEqual(balance,{amountUsd:12.34,bonusUsd:1.25,frozenUsd:0.5});
});

test("CJ request retries QPS 1600200 after pacing token and data calls",async()=>{
 clearTokenCache();let dataCalls=0;const gates=[],waits=[];
 const fetchImpl=async url=>{
  if(url.includes("/authentication/getAccessToken"))return response({success:true,data:{accessToken:"retry-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}});
  dataCalls++;if(dataCalls===1)return response({success:false,code:1600200,message:"Too Many Requests, QPS limit is 1 time/1second"});
  return response({result:true,data:{loaded:true}});
 };
 const result=await cjRequest("/product/query",{env:{CJ_API_KEY:"retry-key"},fetchImpl,rateGate:async()=>{gates.push(1);},sleepImpl:async ms=>waits.push(ms)});
 assert.deepEqual(result.data,{loaded:true});assert.equal(dataCalls,2);assert.equal(gates.length,3);assert.deepEqual(waits,[1250]);clearTokenCache();
});

test("CJ request gate also paces the initial access-token request",async()=>{
 clearTokenCache();const calls=[],gates=[];
 const fetchImpl=async url=>{calls.push(url);return url.includes("/authentication/getAccessToken")?response({success:true,data:{accessToken:"gate-token",accessTokenExpiryDate:new Date(Date.now()+3600000).toISOString()}}):response({result:true,data:{ok:true}});};
 await cjRequest("/product/query",{env:{CJ_API_KEY:"gate-key"},fetchImpl,rateGate:async()=>{gates.push(gates.length+1);}});
 assert.equal(calls.length,2);assert.equal(gates.length,2);clearTokenCache();
});