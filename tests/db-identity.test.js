"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { tokenMatches, getNeonEndpointId } = require("../lib/handlers/internal/db-identity")._test;

test("diagnostic token comparison rejects missing and mismatched credentials", () => {
  assert.equal(tokenMatches("", "expected"), false);
  assert.equal(tokenMatches("wrong", "expected"), false);
  assert.equal(tokenMatches("expected", "expected"), true);
});

test("Neon endpoint parser returns only the endpoint identifier", () => {
  assert.equal(
    getNeonEndpointId("postgresql://user:secret@ep-example-123-pooler.us-east-1.aws.neon.tech/db?sslmode=require"),
    "ep-example-123"
  );
});

test("endpoint parser rejects non-Neon and malformed connection strings", () => {
  assert.equal(getNeonEndpointId("postgresql://user:secret@db.example.com/app"), null);
  assert.equal(getNeonEndpointId("not-a-url"), null);
});
