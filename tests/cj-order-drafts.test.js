"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");

function destinationCode(address) {
  const code = String(address?.countryCode || address?.country_code || "").trim().toUpperCase();
  if (code === "NG" || String(address?.countryName || address?.country || "").trim().toLowerCase() === "nigeria") return "NG";
  return /^[A-Z]{2}$/.test(code) ? code : "";
}

test("Nigerian destinations are identified and excluded from CJ", () => {
  assert.equal(destinationCode({ countryCode: "NG", countryName: "Nigeria" }), "NG");
  assert.equal(destinationCode({ country: "Nigeria" }), "NG");
});
test("international ISO country codes are accepted", () => {
  assert.equal(destinationCode({ countryCode: "US" }), "US");
  assert.equal(destinationCode({ country_code: "GB" }), "GB");
});
test("missing and malformed destination codes are rejected", () => {
  assert.equal(destinationCode({ countryCode: "USA" }), "");
  assert.equal(destinationCode({}), "");
});
