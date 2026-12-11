"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { parseOrderReportQuery } = require("../lib/admin/order-reporting");

test("order report query applies safe pagination defaults", () => {
  assert.deepEqual(parseOrderReportQuery({}), {
    page: 1, pageSize: 25, offset: 0, attentionOnly: false, dateFrom: null, dateToExclusive: null
  });
  assert.equal(parseOrderReportQuery({ page: "3", pageSize: "50" }).offset, 100);
});

test("order report query accepts valid inclusive date ranges", () => {
  const result = parseOrderReportQuery({ dateFrom: "2026-12-01", dateTo: "2026-12-11" });
  assert.equal(result.dateFrom, "2026-12-01T00:00:00.000Z");
  assert.equal(result.dateToExclusive, "2026-12-12T00:00:00.000Z");
});

test("order report query rejects invalid dates and reversed ranges", () => {
  assert.throws(() => parseOrderReportQuery({ dateFrom: "2026-02-30" }), /invalid_date_from/);
  assert.throws(() => parseOrderReportQuery({ dateTo: "11-12-2026" }), /invalid_date_to/);
  assert.throws(() => parseOrderReportQuery({ dateFrom: "2026-12-12", dateTo: "2026-12-11" }), /invalid_date_range/);
});

test("order report query rejects unsafe or excessive pagination", () => {
  for (const query of [
    { page: "0" }, { page: "-1" }, { page: "1.5" },
    { page: "1000001" }, { pageSize: "0" }, { pageSize: "101" },
    { pageSize: "1e2" }
  ]) assert.throws(() => parseOrderReportQuery(query), /invalid_pagination/);
});

test("order report query validates the operational attention filter", () => {
  assert.equal(parseOrderReportQuery({ attentionOnly: "true" }).attentionOnly, true);
  assert.equal(parseOrderReportQuery({ attentionOnly: "false" }).attentionOnly, false);
  assert.equal(parseOrderReportQuery({}).attentionOnly, false);
  assert.throws(() => parseOrderReportQuery({ attentionOnly: "yes" }), /invalid_attention_filter/);
});


test("supplier order references are not part of operational attention rules", () => {
  const handler = fs.readFileSync(path.join(__dirname, "../lib/handlers/admin/orders.js"), "utf8");
  const exceptionLogic = handler.slice(handler.indexOf("const attentionRows"), handler.indexOf("const rows = await sql"));
  assert.doesNotMatch(exceptionLogic, /supplier_order_reference/);
  assert.doesNotMatch(exceptionLogic, /missingSupplierReference|missing_supplier_reference/);
});
