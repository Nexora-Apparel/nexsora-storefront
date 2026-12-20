"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const handlers = [
  "lib/handlers/admin/cj/mapping-approval.js",
  "lib/handlers/admin/cj/order-drafts.js",
  "lib/handlers/admin/cj/order-freight-refresh.js",
  "lib/handlers/admin/cj/shipping-quotes-refresh.js"
].map(file => ({ file, source: fs.readFileSync(path.join(root, file), "utf8") }));

for (const handler of handlers) {
  test(`${handler.file} commits its audit record with its data write`, () => {
    assert.match(handler.source, /WITH [a-z]+ AS \(/);
    assert.match(handler.source, /logged AS \(/);
    assert.match(handler.source, /INSERT INTO audit_events/);
    assert.match(handler.source, /RETURNING entity_id/);
    assert.match(handler.source, /INNER JOIN logged ON logged\.entity_id/);
    assert.doesNotMatch(handler.source, /await audit\(/);
  });
}

test("CJ approval and order-draft creation recheck time-sensitive eligibility at write time", () => {
  const approval = handlers.find(x => x.file.endsWith("mapping-approval.js")).source;
  const drafts = handlers.find(x => x.file.endsWith("order-drafts.js")).source;
  assert.match(approval, /supplier_inventory_checked_at >= now\(\) - interval '6 hours'/);
  assert.match(approval, /expires_at > now\(\)/);
  assert.match(drafts, /o\.status = 'paid'/);
  assert.match(drafts, /pa\.status = 'successful'/);
  assert.match(drafts, /q\.expires_at > now\(\)/);
});

test("CJ mapping approval reports a safe diagnostic stage instead of hiding every exception", () => {
  const approval = handlers.find(x => x.file.endsWith("mapping-approval.js")).source;
  assert.match(approval, /let stage = "request_validation"/);
  assert.match(approval, /stage = "database_mapping_lookup"/);
  assert.match(approval, /stage = "destination_freight_lookup"/);
  assert.match(approval, /stage = "approval_and_audit_transaction"/);
  assert.match(approval, /console\.error\("\[cj-mapping-approval\] failed"/);
  assert.match(approval, /diagnosticCode/);
  assert.match(approval, /stage,\s*diagnosticCode/);
});

test("CJ mapping approval explicitly types JSONB metadata parameters", () => {
  const approval = handlers.find(x => x.file.endsWith("mapping-approval.js")).source;
  assert.ok(approval.includes("'destination_country', ${destination}::text"));
});


test("CJ approval SQL explicitly casts every parameter used in the atomic approval statement", () => {
  const approval = handlers.find(x => x.file.endsWith("mapping-approval.js")).source;
  const transaction = approval.split('stage = "approval_and_audit_transaction";')[1] || "";
  assert.match(transaction, /\$\{mappingId\}::uuid/);
  assert.match(transaction, /\$\{productId\}::uuid/);
  assert.match(transaction, /\$\{destination\}::text/);
  assert.match(transaction, /\$\{admin\.id\}::uuid/);
  assert.doesNotMatch(transaction, /::text::text/);
});

test("CJ mapping approval accepts positive CJ warehouse OR factory stock", () => {
  const approval = handlers.find(x => x.file.endsWith("mapping-approval.js")).source;
  assert.match(approval, /const cjWarehouseStock = Number\(mapping\.supplier_cj_stock_quantity \|\| 0\)/);
  assert.match(approval, /const factoryStock = Number\(mapping\.supplier_factory_stock_quantity \|\| 0\)/);
  assert.match(approval, /const available = cjWarehouseStock \+ factoryStock/);
  assert.match(approval, /COALESCE\(supplier_cj_stock_quantity, 0\) \+ COALESCE\(supplier_factory_stock_quantity, 0\)\) > 0/);
  assert.match(approval, /'supplier_stock_source'/);
});
