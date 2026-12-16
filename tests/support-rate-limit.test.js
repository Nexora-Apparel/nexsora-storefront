"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {consumeSupportLimit}=require("../lib/support-rate-limit");

test("support rate limiter accepts an allowed counter update",async()=>{
 let captured;
 const sql=async(strings,...values)=>{captured={query:strings.join("?"),values};return [{attempts:1}];};
 assert.equal(await consumeSupportLimit(sql,"support-ip|203.0.113.10",10),true);
 assert.match(captured.query,/ON CONFLICT\(key_hash\) DO UPDATE/);
 assert.match(captured.query,/attempts<\?/);
 assert.match(captured.query,/interval .1 hour./);
 assert.equal(captured.values.length,2);
});

test("support rate limiter rejects requests after the fixed-window limit",async()=>{
 const sql=async()=>[];
 assert.equal(await consumeSupportLimit(sql,"support-ip|203.0.113.10",10),false);
});

test("support rate limiter hashes the stored key",async()=>{
 let values;
 const sql=async(strings,...args)=>{values=args;return [{attempts:1}];};
 await consumeSupportLimit(sql,"support-email|customer@example.com",3);
 assert.match(values[0],/^[a-f0-9]{64}$/);
 assert.notEqual(values[0],"support-email|customer@example.com");
});
