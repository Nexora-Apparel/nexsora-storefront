"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { destinationCode, isInternationalDestination, hasFreshInventoryTimestamp, isRecipientAddressComplete, supportsCurrentFreightQuantity } = require("../lib/cj/order-draft-validation");

test("Nigerian destinations are identified and excluded from CJ", () => {
  assert.equal(destinationCode({ countryCode: "NG", countryName: "Nigeria" }), "NG");
  assert.equal(destinationCode({ country: "Nigeria" }), "NG");
  assert.equal(isInternationalDestination({ countryCode: "NG" }), false);
});
test("international ISO country codes are accepted", () => {
  assert.equal(destinationCode({ countryCode: "US" }), "US");
  assert.equal(destinationCode({ country_code: "GB" }), "GB");
  assert.equal(isInternationalDestination({ countryCode: "US" }), true);
});
test("missing and malformed destination codes are rejected", () => {
  assert.equal(destinationCode({ countryCode: "USA" }), "");
  assert.equal(destinationCode({}), "");
  assert.equal(isInternationalDestination({ countryCode: "USA" }), false);
});
test("inventory must have a valid timestamp within the six-hour freshness window", () => {
  const now = Date.parse("2026-12-16T12:00:00.000Z");
  assert.equal(hasFreshInventoryTimestamp("2026-12-16T08:00:00.000Z", now), true);
  assert.equal(hasFreshInventoryTimestamp("2026-12-16T05:59:00.000Z", now), false);
  assert.equal(hasFreshInventoryTimestamp("2026-12-16T13:00:00.000Z", now), false);
  assert.equal(hasFreshInventoryTimestamp("invalid", now), false);
});
test("current freight snapshots are accepted only for one unit", () => {
  assert.equal(supportsCurrentFreightQuantity(1), true);
  assert.equal(supportsCurrentFreightQuantity(2), false);
  assert.equal(supportsCurrentFreightQuantity(0), false);
});

test("recipient details must be complete before a supplier draft is prepared", () => {
  assert.equal(isRecipientAddressComplete({customer_name:"Buyer",customer_phone:"+15550000000",shipping_address:{line1:"1 Main St",city:"Boston",countryCode:"US"}}), true);
  assert.equal(isRecipientAddressComplete({customer_name:"Buyer",customer_phone:"",shipping_address:{line1:"1 Main St",city:"Boston",countryCode:"US"}}), false);
  assert.equal(isRecipientAddressComplete({customer_name:"Buyer",customer_phone:"+15550000000",shipping_address:{line1:"",city:"Boston",countryCode:"US"}}), false);
});
