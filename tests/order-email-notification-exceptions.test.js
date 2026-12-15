"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { listOrderNotificationExceptions } = require("../lib/email/notification-exceptions");

test("exception monitor returns read-only failed, retryable and uncertain records", async () => {
  let queryText = "";
  let values = [];
  const expected = [
    { event_key: "order-1:order_confirmation", exception_type: "uncertain", status: "sending" },
    { event_key: "order-2:shipment_dispatched", exception_type: "failed", status: "failed" },
    { event_key: "order-3:delivery_confirmed", exception_type: "retryable", status: "pending" }
  ];
  const sql = async (parts, ...params) => {
    queryText = parts.join("?");
    values = params;
    return expected;
  };
  const result = await listOrderNotificationExceptions({ sql, limit: 1000 });
  assert.deepEqual(result, expected);
  assert.match(queryText, /now\(\) - interval '23 hours'/);
  assert.match(queryText, /n\.status = 'sending'/);
  assert.match(queryText, /n\.status = 'failed'/);
  assert.match(queryText, /n\.status IN \('failed', 'pending'\)/);
  assert.match(queryText, /ORDER BY/);
  assert.deepEqual(values, [100]);
});

test("exception monitor clamps invalid and low limits safely", async () => {
  const limits = [];
  const sql = async (_parts, limit) => { limits.push(limit); return []; };
  await listOrderNotificationExceptions({ sql, limit: 0 });
  await listOrderNotificationExceptions({ sql, limit: 7 });
  await listOrderNotificationExceptions({ sql, limit: 100 });
  assert.deepEqual(limits, [1, 7, 100]);
});
