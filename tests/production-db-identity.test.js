"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getNeonEndpointId,
  isDiagnosticEnabled,
  hasValidBearerToken
} = require("../lib/handlers/internal/production-db-identity")._test;

const enabledEnvironment = {
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "main",
  NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_ENABLED: "true",
  NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN: "0123456789abcdef0123456789abcdef",
  NEXSORA_EXPECTED_PRODUCTION_NEON_ENDPOINT_ID: "ep-polished-night-aw8loktb"
};

test("extracts only the Neon endpoint identifier", () => {
  assert.equal(
    getNeonEndpointId("postgresql://user:secret@ep-polished-night-aw8loktb-pooler.c-12.us-east-1.aws.neon.tech/neondb?sslmode=require"),
    "ep-polished-night-aw8loktb"
  );
});

test("rejects malformed and non-Neon connection strings", () => {
  assert.equal(getNeonEndpointId("not-a-url"), null);
  assert.equal(getNeonEndpointId("postgresql://user:secret@db.example.com/app"), null);
});

test("production diagnostic is disabled unless every production-only gate is present", () => {
  assert.equal(isDiagnosticEnabled(enabledEnvironment), true);
  assert.equal(isDiagnosticEnabled({ ...enabledEnvironment, VERCEL_ENV: "preview" }), false);
  assert.equal(isDiagnosticEnabled({ ...enabledEnvironment, VERCEL_GIT_COMMIT_REF: "development/storefront-build" }), false);
  assert.equal(isDiagnosticEnabled({ ...enabledEnvironment, NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_ENABLED: "false" }), false);
  assert.equal(isDiagnosticEnabled({ ...enabledEnvironment, NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN: "" }), false);
  assert.equal(isDiagnosticEnabled({ ...enabledEnvironment, NEXSORA_EXPECTED_PRODUCTION_NEON_ENDPOINT_ID: "" }), false);
});

test("bearer token comparison accepts only the exact configured token", () => {
  const req = { headers: { authorization: "Bearer 0123456789abcdef0123456789abcdef" } };
  assert.equal(hasValidBearerToken(req, enabledEnvironment.NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN), true);
  assert.equal(hasValidBearerToken({ headers: { authorization: "Bearer wrong" } }, enabledEnvironment.NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN), false);
  assert.equal(hasValidBearerToken({ headers: {} }, enabledEnvironment.NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN), false);
  assert.equal(hasValidBearerToken(req, "different-token"), false);
});
