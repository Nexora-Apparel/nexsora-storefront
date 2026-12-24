"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseRawJsonBody } = require("../lib/raw-json-body");

function responseRecorder() {
  return {
    statusCode: 200,
    payload: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; }
  };
}

test("raw webhook bodies require an application/json content type", async () => {
  const req = { method: "POST", headers: { "content-type": "text/plain" }, rawBody: Buffer.from("{}") };
  const res = responseRecorder();
  assert.equal(await parseRawJsonBody(req, res), false);
  assert.equal(res.statusCode, 415);
  assert.equal(res.payload.error, "json_content_type_required");
});

test("JSON media type matching is exact rather than substring-based", async () => {
  const req = { method: "POST", headers: { "content-type": "text/application/jsonp" }, rawBody: Buffer.from("{}") };
  const res = responseRecorder();
  assert.equal(await parseRawJsonBody(req, res), false);
  assert.equal(res.statusCode, 415);
  assert.equal(res.payload.error, "json_content_type_required");
});

test("pre-buffered raw webhook bodies enforce the 5 MiB limit", async () => {
  const req = {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    rawBody: Buffer.alloc(5 * 1024 * 1024 + 1, 0x20)
  };
  const res = responseRecorder();
  assert.equal(await parseRawJsonBody(req, res), false);
  assert.equal(res.statusCode, 413);
  assert.equal(res.payload.error, "request_too_large");
});

test("pre-parsed runtime body buffers also enforce the 5 MiB limit", async () => {
  const req = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: Buffer.alloc(5 * 1024 * 1024 + 1, 0x20),
    async *[Symbol.asyncIterator]() {}
  };
  const res = responseRecorder();
  assert.equal(await parseRawJsonBody(req, res), false);
  assert.equal(res.statusCode, 413);
  assert.equal(res.payload.error, "request_too_large");
});

test("pre-buffered raw webhook bodies reject malformed JSON", async () => {
  const req = {
    method: "POST",
    headers: { "content-type": "application/json" },
    rawBody: Buffer.from("{invalid")
  };
  const res = responseRecorder();
  assert.equal(await parseRawJsonBody(req, res), false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.payload.error, "invalid_json");
});

test("valid pre-buffered raw webhook JSON is parsed without changing its signed bytes", async () => {
  const rawBody = Buffer.from('{"event":"charge.success","data":{"id":123}}');
  const req = { method: "POST", headers: { "content-type": "application/json" }, rawBody };
  const res = responseRecorder();
  assert.equal(await parseRawJsonBody(req, res), true);
  assert.deepEqual(req.body, { event: "charge.success", data: { id: 123 } });
  assert.equal(req.rawBody, rawBody);
  assert.equal(res.payload, null);
});

test("non-mutating HTTP methods do not require JSON parsing", async () => {
  const req = { method: "GET", headers: {} };
  const res = responseRecorder();
  assert.equal(await parseRawJsonBody(req, res), true);
  assert.equal(res.payload, null);
});
