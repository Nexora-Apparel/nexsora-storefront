"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { acquireCjRequestSlot, SLOT_INTERVAL_MS } = require("../lib/cj/rate-limit");
test("uses a shared atomic database slot and waits for its assigned time", async () => {
  let queryText = "", queryValues = [], slept = 0;
  const sql = async (strings, ...values) => { queryText = strings.join("?"); queryValues = values; return [{ wait_ms: 500 }]; };
  await acquireCjRequestSlot({ sql, sleepImpl: async ms => { slept = ms; } });
  assert.match(queryText, /ON CONFLICT \(gate_key\) DO UPDATE/);
  assert.match(queryText, /GREATEST\(now\(\), cj_api_request_gate.next_request_at\)/);
  assert.equal(queryValues[0], SLOT_INTERVAL_MS); assert.equal(slept, 535);
});