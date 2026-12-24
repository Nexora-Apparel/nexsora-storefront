"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createCjManualSubmitHandler } = require("../lib/handlers/admin/cj/order-submit-core");

const ORDER_ID = "4d8a3907-73cb-46b4-97bf-664fb08d9a80";

function responseRecorder() {
  return {
    statusCode: 200, payload: null, headers: {},
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
    setHeader(name, value) { this.headers[name] = value; return this; }
  };
}

function makeHandler(overrides = {}) {
  const calls = { auth: 0, database: 0, draftRead: 0, audit: 0, submit: 0 };
  const sql = {
    query: async (statement) => {
      if (statement.includes("SELECT id, status")) {
        calls.draftRead++;
        return { rows: overrides.drafts === undefined ? [{ id: "draft-1", status: "pending_review" }] : overrides.drafts };
      }
      if (statement.includes("INSERT INTO audit_events")) {
        calls.audit++;
        return { rows: [] };
      }
      return { rows: [] };
    }
  };
  const deps = {
    setSecurityHeaders: () => {},
    rejectMethod: (res, allowed) => { res.setHeader("Allow", allowed.join(", ")); return res.status(405).json({ ok: false, error: "method_not_allowed" }); },
    requireAdmin: async () => { calls.auth++; return overrides.admin === undefined ? { id: "admin-1", role: "owner" } : overrides.admin; },
    database: () => { calls.database++; return sql; },
    submitPaidOrderToCJ: async () => { calls.submit++; return { created: true, status: "awaiting_manual_payment", cjOrderId: "CJ-123", amountUsd: 12.5 }; },
    text: (value, max) => String(value ?? "").trim().slice(0, max),
    env: { NEXSORA_ORDER_CREATION_READY: "true", CJ_ORDER_API_KEY: "configured", ...(overrides.env || {}) }
  };
  return { handler: createCjManualSubmitHandler({ ...deps, ...(overrides.dependencies || {}) }), calls };
}

test("manual CJ submission is POST-only", async () => {
  const { handler, calls } = makeHandler();
  const res = responseRecorder();
  await handler({ method: "GET" }, res);
  assert.equal(res.statusCode, 405);
  assert.equal(calls.auth, 0);
});

test("manual CJ submission requires an authenticated owner", async () => {
  const { handler, calls } = makeHandler({ admin: { id: "staff-1", role: "staff" } });
  const res = responseRecorder();
  await handler({ method: "POST", body: { orderId: ORDER_ID } }, res);
  assert.equal(res.statusCode, 403);
  assert.equal(res.payload.error, "owner_role_required");
  assert.equal(calls.submit, 0);
});

test("manual CJ submission rejects invalid order IDs", async () => {
  const { handler, calls } = makeHandler();
  const res = responseRecorder();
  await handler({ method: "POST", body: { orderId: "not-an-id" } }, res);
  assert.equal(res.statusCode, 400);
  assert.equal(calls.database, 0);
  assert.equal(calls.submit, 0);
});

test("manual CJ submission remains fail-closed when the order-creation gate is closed", async () => {
  const { handler, calls } = makeHandler({ env: { NEXSORA_ORDER_CREATION_READY: "false" } });
  const res = responseRecorder();
  await handler({ method: "POST", body: { orderId: ORDER_ID } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.payload.error, "supplier_order_creation_gate_closed");
  assert.equal(calls.database, 0);
  assert.equal(calls.submit, 0);
});

test("manual CJ submission requires the existing owner-review draft", async () => {
  const { handler, calls } = makeHandler({ drafts: [] });
  const res = responseRecorder();
  await handler({ method: "POST", body: { orderId: ORDER_ID } }, res);
  assert.equal(res.statusCode, 409);
  assert.equal(res.payload.error, "cj_owner_review_draft_required");
  assert.equal(calls.submit, 0);
});

test("owner can explicitly create an unpaid CJ order without enabling webhook auto-submit", async () => {
  const { handler, calls } = makeHandler({ env: { NEXSORA_CJ_AUTO_SUBMIT_ENABLED: "false" } });
  const res = responseRecorder();
  await handler({ method: "POST", body: { orderId: ORDER_ID } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.cjOrderId, "CJ-123");
  assert.equal(res.payload.paymentRequired, true);
  assert.equal(res.payload.paymentCharged, false);
  assert.equal(calls.audit, 1);
  assert.equal(calls.submit, 1);
});

test("manual CJ submission refuses when the separate order API key is missing", async () => {
  const { handler, calls } = makeHandler({ env: { CJ_ORDER_API_KEY: "" } });
  const res = responseRecorder();
  await handler({ method: "POST", body: { orderId: ORDER_ID } }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.payload.error, "cj_order_api_key_missing");
  assert.equal(calls.submit, 0);
});
