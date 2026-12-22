"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { hasShipmentDetails } = require("../lib/admin/fulfillment");

test("shipment requires a non-empty carrier and tracking number", () => {
  assert.equal(hasShipmentDetails("DHL", "TRACK-123"), true);
  assert.equal(hasShipmentDetails("  DHL ", " TRACK-123 "), true);
});

test("shipment validation rejects missing, blank, or non-string details", () => {
  assert.equal(hasShipmentDetails("", "TRACK-123"), false);
  assert.equal(hasShipmentDetails("DHL", ""), false);
  assert.equal(hasShipmentDetails("   ", "TRACK-123"), false);
  assert.equal(hasShipmentDetails("DHL", "   "), false);
  assert.equal(hasShipmentDetails(null, "TRACK-123"), false);
  assert.equal(hasShipmentDetails("DHL", undefined), false);
});
