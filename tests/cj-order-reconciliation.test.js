"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { inspectCJOrder, normalizeCJOrder } = require("../lib/cj/order-reconciliation");

const draft = { order_number: "NXS-20261221-0001", cj_order_id: null };

test("CJ reconciliation classifies an existing created order without mutating it", async () => {
  let calls = 0;
  const result = await inspectCJOrder({ draft, request: async (path, options) => {
    calls++;
    assert.match(path, /getOrderDetail\?orderId=NXS-20261221-0001$/);
    assert.equal(options.method, "GET");
    return { data: { orderNum: draft.order_number, orderId: "1234567890123456789", orderStatus: "CREATED" } };
  }});
  assert.equal(calls, 1);
  assert.equal(result.state, "created_not_in_cart");
  assert.equal(result.orderId, "1234567890123456789");
});

test("CJ reconciliation identifies unpaid orders for manual payment only", async () => {
  const result = normalizeCJOrder({ orderNum: draft.order_number, orderStatus: "UNPAID", shipmentOrderId: "ship-1" });
  assert.equal(result.state, "awaiting_manual_payment");
  assert.equal(result.shipmentOrderId, "ship-1");
});

test("CJ reconciliation refuses identity mismatches", async () => {
  const result = await inspectCJOrder({ draft, request: async () => ({
    data: { orderNum: "ANOTHER-ORDER", orderStatus: "UNPAID" }
  })});
  assert.equal(result.state, "identity_mismatch");
});

test("explicit CJ order-not-found response is distinct from transport failure", async () => {
  const result = await inspectCJOrder({ draft, request: async () => {
    const error = new Error("cj_api_request_failed");
    error.cjCode = 1603100;
    throw error;
  }});
  assert.equal(result.state, "not_found_or_not_owned");
});

test("transport errors remain indeterminate and never authorize replay", async () => {
  const result = await inspectCJOrder({ draft, request: async () => { throw new Error("timeout"); } });
  assert.equal(result.state, "indeterminate");
  assert.equal(result.reason, "cj_lookup_unavailable");
});

test("unknown CJ status remains indeterminate", () => {
  assert.equal(normalizeCJOrder({ orderStatus: "MAYBE" }).state, "indeterminate");
});

test("CJ result without the NEXSORA order number is not accepted as a verified match", async () => {
  const result = await inspectCJOrder({ draft, request: async () => ({
    data: { orderStatus: "UNPAID" }
  })});
  assert.equal(result.state, "identity_unverified");
});
