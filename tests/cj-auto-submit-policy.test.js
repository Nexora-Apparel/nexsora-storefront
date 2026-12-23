"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isCjAutoSubmitEnabled } = require("../lib/cj/auto-submit-policy");

test("manual fulfilment remains the default even when payment order creation is enabled", () => {
  assert.equal(isCjAutoSubmitEnabled({ NEXSORA_ORDER_CREATION_READY: "true" }), false);
  assert.equal(isCjAutoSubmitEnabled({}), false);
});

test("CJ auto-submit requires its own explicit opt-in and order creation readiness", () => {
  assert.equal(isCjAutoSubmitEnabled({
    NEXSORA_ORDER_CREATION_READY: "true",
    NEXSORA_CJ_AUTO_SUBMIT_ENABLED: "true"
  }), true);
  assert.equal(isCjAutoSubmitEnabled({
    NEXSORA_ORDER_CREATION_READY: "false",
    NEXSORA_CJ_AUTO_SUBMIT_ENABLED: "true"
  }), false);
  assert.equal(isCjAutoSubmitEnabled({
    NEXSORA_ORDER_CREATION_READY: "true",
    NEXSORA_CJ_AUTO_SUBMIT_ENABLED: "false"
  }), false);
});
