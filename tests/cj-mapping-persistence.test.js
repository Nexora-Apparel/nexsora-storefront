"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const handler = fs.readFileSync(path.join(root, "lib/handlers/admin/cj/mappings.js"), "utf8");
const approvalHandler = fs.readFileSync(path.join(root, "lib/handlers/admin/cj/mapping-approval.js"), "utf8");
const migration = fs.readFileSync(path.join(root, "database/migrations/0024_cj_mapping_history_safe_replacement.sql"), "utf8");

test("CJ mapping replacement and audit are committed in one transaction", () => {
  assert.match(handler, /await sql\.transaction\(statements\)/);
  assert.match(handler, /statements\.push\(sql/);
  assert.match(handler, /INSERT INTO audit_events/);
});

test("CJ mapping saves retain matching mapping IDs and freight quote history", () => {
  assert.ok(handler.includes('WHERE product_id = ${productId}'));
  assert.ok(handler.includes('supplier_variant_id = ${mapping.supplier_variant_id}'));
  assert.match(handler, /mapping_status = 'disabled'/);
  assert.doesNotMatch(handler, /DELETE FROM product_supplier_mappings/);
  assert.match(migration, /DROP CONSTRAINT IF EXISTS product_supplier_mappings_supplier_code_supplier_variant_id_key/);
  assert.match(migration, /WHERE mapping_status <> 'disabled'/);
  assert.match(migration, /active_supplier_variant_unique/);
  assert.match(migration, /active_store_variant_unique/);
  assert.match(migration, /active_default_variant_unique/);
});

test("CJ mapping writes are blocked until migration 0024 indexes are present", () => {
  assert.match(handler, /to_regclass\('public\.product_supplier_mappings_active_supplier_variant_unique'\)/);
  assert.match(handler, /to_regclass\('public\.product_supplier_mappings_active_store_variant_unique'\)/);
  assert.match(handler, /to_regclass\('public\.product_supplier_mappings_active_default_variant_unique'\)/);
  assert.match(handler, /cj_mapping_schema_not_applied/);
});

test("CJ mapping reconciliation activates variants sequentially after disabling old set", () => {
  const disableAt = handler.indexOf("SET mapping_status = 'disabled'");
  const loopAt = handler.indexOf("for (const mapping of rows)");
  const activateAt = handler.indexOf("SET mapping_status = 'pending'");
  assert.ok(disableAt >= 0 && loopAt > disableAt && activateAt > loopAt);
  assert.match(handler, /idempotent: true/);
  assert.match(handler, /mappingStatus: "pending"/);
  assert.match(handler, /supplier_variant_or_store_variant_already_mapped/);
});

test("CJ mapping approval and audit are one atomic statement", () => {
  assert.match(approvalHandler, /WITH updated AS \(/);
  assert.match(approvalHandler, /logged AS \(/);
  assert.match(approvalHandler, /INSERT INTO audit_events/);
  assert.match(approvalHandler, /FROM updated[\s\S]*RETURNING entity_id/);
  assert.match(approvalHandler, /INNER JOIN logged ON logged\.entity_id/);
  assert.doesNotMatch(approvalHandler, /await audit\(/);
});

test("CJ mapping approval rechecks inventory and freight eligibility at write time", () => {
  assert.match(approvalHandler, /supplier_inventory_checked_at >= now\(\) - interval '6 hours'/);
  assert.match(approvalHandler, /supplier_inventory_checked_at <= now\(\)/);
  assert.match(approvalHandler, /supplier_cost_usd_cents IS NOT NULL/);
  assert.match(approvalHandler, /COALESCE\(supplier_cj_stock_quantity, 0\)/);
  assert.match(approvalHandler, /expires_at > now\(\)/);
  assert.match(approvalHandler, /mapping_status = 'pending'/);
});

test("CJ mapping approval rejects invalid or future inventory timestamps", () => {
  assert.match(approvalHandler, /Number\.isFinite\(inventoryCheckedAt\)/);
  assert.match(approvalHandler, /inventoryCheckedAt > Date\.now\(\)/);
});
