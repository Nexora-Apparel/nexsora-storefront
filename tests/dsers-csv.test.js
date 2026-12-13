const test = require("node:test");
const assert = require("node:assert/strict");
const { csv, parseAddress } = require("../lib/dsers-csv");

test("CSV serializer quotes values and escapes embedded quotes", () => {
  assert.equal(csv([["Order number", "Name"], ["NXS-1", 'Ada "A"']]),
    '"Order number","Name"\r\n"NXS-1","Ada ""A"""\r\n');
});

test("address parser normalizes DSers fields and accepts optional address line 2", () => {
  const parsed = parseAddress({
    country: "United States",
    address1: "123 Main St., Apt #4",
    province: "California",
    city: "San Diego",
    postalCode: "92101",
    phone: "+1 (619) 555-0100",
    fullName: "Ada Lovelace"
  });
  assert.deepEqual(parsed, {
    country: "United States",
    address1: "123 Main St Apt 4",
    address2: "Not Applicable",
    province: "California",
    city: "San Diego",
    zip: "92101",
    mobile: "+16195550100",
    name: "Ada Lovelace",
    email: ""
  });
});

test("address parser rejects country codes and incomplete destination data", () => {
  assert.equal(parseAddress({ country: "US", address1: "1 Main", province: "CA", city: "LA", zip: "90001", phone: "+12125550100" }), null);
  assert.equal(parseAddress({ country: "United States", address1: "1 Main", city: "LA", zip: "90001", phone: "+12125550100" }), null);
  assert.equal(parseAddress("not-json"), null);
});
