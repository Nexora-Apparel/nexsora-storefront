"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { saveFulfilmentUpdate } = require("../lib/admin/order-fulfilment");

const input = {
  adminId: "admin-1",
  id: "order-1",
  expectedStatus: "processing",
  nextStatus: "shipped",
  supplierRef: null,
  carrier: "Carrier",
  tracking: "TRACK-123",
  trackingUrl: "https://carrier.example/track/TRACK-123",
  notes: null
};

test("manual fulfilment update compares the expected state and audits in one statement", async () => {
  let captured;
  const expectedRow = { id: "order-1", status: "shipped", tracking_number: "TRACK-123" };
  const sql = async (strings, ...values) => {
    captured = { query: strings.join("?"), values };
    return [expectedRow];
  };
  const result = await saveFulfilmentUpdate({ ...input, sql });
  assert.equal(result, expectedRow);
  assert.match(captured.query, /status::text = \?/);
  assert.match(captured.query, /INSERT INTO audit_events/);
  assert.match(captured.query, /FROM updated/);
  assert.match(captured.query, /INNER JOIN audited ON audited\.entity_id = updated\.id/);
  assert.ok(captured.values.includes("processing"));
  assert.ok(captured.values.includes("admin-1"));
});

test("stale fulfilment update returns null without a committed audit result", async () => {
  const result = await saveFulfilmentUpdate({ ...input, sql: async () => [] });
  assert.equal(result, null);
});
