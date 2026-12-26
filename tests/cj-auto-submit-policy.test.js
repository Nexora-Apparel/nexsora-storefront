"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isCjAutoSubmitEnabled } = require("../lib/cj/auto-submit-policy");

test("customer order creation readiness does not enable CJ auto submission", () => {
  assert.equal(isCjAutoSubmitEnabled({ NEXSORA_ORDER_CREATION_READY: "true" }), false);
});

test("CJ auto submission remains disabled by default", () => {
  assert.equal(isCjAutoSubmitEnabled({}), false);
  assert.equal(isCjAutoSubmitEnabled({ NEXSORA_CJ_AUTO_SUBMIT_READY: "false" }), false);
});

test("CJ auto submission requires its own explicit release gate", () => {
  assert.equal(isCjAutoSubmitEnabled({ NEXSORA_CJ_AUTO_SUBMIT_READY: "true" }), true);
});
