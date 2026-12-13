"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { _test: { tokenMatches, getNeonEndpointId } } = require("../lib/handlers/internal/db-identity");

test("diagnostic token comparison accepts only an exact match", () => {
  assert.equal(tokenMatches("one-time-secret", "one-time-secret"), true);
  assert.equal(tokenMatches("wrong-secret", "one-time-secret"), false);
  assert.equal(tokenMatches("", "one-time-secret"), false);
  assert.equal(tokenMatches("one-time-secret", ""), false);
});

test("Neon endpoint parser returns only the endpoint identifier", () => {
  assert.equal(getNeonEndpointId("postgresql://user:pass@ep-example-123.c-12.us-east-1.aws.neon.tech/db?sslmode=require"), "ep-example-123");
  assert.equal(getNeonEndpointId("postgresql://user:pass@ep-example-123-pooler.c-12.us-east-1.aws.neon.tech/db"), "ep-example-123");
  assert.equal(getNeonEndpointId("postgresql://user:pass@db.example.com/db"), null);
  assert.equal(getNeonEndpointId("not-a-url"), null);
});
