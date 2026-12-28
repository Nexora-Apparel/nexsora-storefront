"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "admin/index.html"), "utf8");
const js = fs.readFileSync(path.join(root, "admin/admin.js"), "utf8");

test("owner workspace exposes an isolated Flutterwave payment diagnostics view", () => {
  assert.match(html, /data-view="payments">Payment checks/);
  assert.match(html, /id="view-payments"/);
  assert.match(html, /does not initialize checkout, charge a customer, create an order/);
});

test("payment diagnostics use read-only status and reference reconciliation requests", () => {
  assert.match(js, /request\("\/api\/admin\/payments\/flutterwave-live-test"\)/);
  assert.match(js, /verifyReference=/);
  assert.match(js, /Check reference with Flutterwave/);
  assert.doesNotMatch(js, /request\("\/api\/admin\/payments\/flutterwave-live-test",\s*\{\s*method:\s*"POST"/);
});


test("payment diagnostics surface sanitized backend status instead of a generic failure", () => {
  assert.match(js, /Payment diagnostics backend unavailable \(503:/);
  assert.match(js, /Payment diagnostics are not enabled on this Store Manager deployment/);
  assert.match(js, /Owner session expired/);
});

test("Flutterwave isolated diagnostics endpoint is permanently read-only", () => {
  const handler = fs.readFileSync(path.join(root, "lib/handlers/admin/payments/flutterwave-live-verification-checkout.js"), "utf8");
  assert.match(handler, /req\.method !== "GET"/);
  assert.match(handler, /rejectMethod\(res, \["GET"\]\)/);
  assert.doesNotMatch(handler, /initializeFlutterwaveLiveTestPayment/);
  assert.match(handler, /paymentInitializationEnabled: false/);
  assert.match(handler, /retryEligible: false/);
});
