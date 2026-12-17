"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const handler = fs.readFileSync(path.join(root, "lib/handlers/admin/cj/mappings.js"), "utf8");
const migration = fs.readFileSync(path.join(root, "database/migrations/0024_cj_mapping_history_safe_replacement.sql"), "utf8");

test("CJ mapping replacement is committed as one database transaction", () => {
  assert.match(handler, /await sql\.transaction\(statements\)/);
  assert.match(handler, /UPDATE product_supplier_mappings/);
  assert.match(handler, /INSERT INTO product_supplier_mappings/);
  assert.match(handler, /INSERT INTO audit_events/);
});

test("CJ mapping re-save updates matching row IDs instead of deleting freight history", () => {
  assert.match(handler, /existing\.supplier_variant_id = incoming\.supplier_variant_id/);
  assert.match(handler, /mapping_status = 'disabled'/);
  assert.doesNotMatch(handler, /DELETE FROM product_supplier_mappings/);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS product_supplier_mappings_supplier_code_supplier_variant_id_key/);
  assert.match(migration, /WHERE mapping_status <> 'disabled'/);
  assert.match(migration, /active_supplier_variant_unique/);
  assert.match(migration, /active_store_variant_unique/);
  assert.match(migration, /active_default_variant_unique/);
});

test("CJ mapping saves report the active set and pending approval state", () => {
  assert.match(handler, /mappingStatus: "pending"/);
  assert.match(handler, /idempotent: true/);
  assert.match(handler, /supplier_variant_or_store_variant_already_mapped/);
});
