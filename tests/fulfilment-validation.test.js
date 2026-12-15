"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { hasShipmentTrackingNumber } = require("../lib/fulfilment-validation");

test("shipment transition requires a non-empty tracking number", () => {
  assert.equal(hasShipmentTrackingNumber(null, null), false);
  assert.equal(hasShipmentTrackingNumber("", "   "), false);
  assert.equal(hasShipmentTrackingNumber(null, "TRK-12345"), true);
});

test("shipment transition accepts an already saved tracking number", () => {
  assert.equal(hasShipmentTrackingNumber("TRK-12345", null), true);
  assert.equal(hasShipmentTrackingNumber("  TRK-12345  ", null), true);
});

test("an explicitly cleared tracking number blocks shipment", () => {
  assert.equal(hasShipmentTrackingNumber("TRK-12345", ""), false);
});
