"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  TEST_AMOUNT_MINOR, TEST_CURRENCY, isTestReference, makeTestReference,
  createFlutterwaveLiveTestRepository
} = require("../lib/payments/flutterwave-live-test-repository");

test("test references are namespaced and generated uniquely", () => {
  const a = makeTestReference();
  const b = makeTestReference();
  assert.match(a, /^nxflt-[a-f0-9]{32}$/);
  assert.notEqual(a, b);
  assert.equal(isTestReference(a), true);
  assert.equal(isTestReference("nxf_normal_order_reference"), false);
  assert.equal(isTestReference("nxflt-short"), false);
});

test("test ledger is fixed to ten USD cents", () => {
  assert.equal(TEST_AMOUNT_MINOR, 10);
  assert.equal(TEST_CURRENCY, "USD");
});

test("repository rejects invalid reference and email before database access", async () => {
  let calls = 0;
  const repository = createFlutterwaveLiveTestRepository(async () => { calls++; return []; });
  await assert.rejects(repository.create({ reference: "nxf-ordinary-order", email: "buyer@example.com" }), /Invalid test payment reference/);
  await assert.rejects(repository.create({ reference: makeTestReference(), email: "not-an-email" }), /valid email/);
  assert.equal(calls, 0);
});

test("successful test payment requires a live initiated unexpired ledger row", async () => {
  const statements = [];
  const sql = async (strings, ...values) => {
    statements.push({ query: strings.join("?"), values });
    return [{ id: "test-row" }];
  };
  const repository = createFlutterwaveLiveTestRepository(sql);
  const result = await repository.markSuccessful({ reference: makeTestReference(), transactionId: "123456789" });
  assert.deepEqual(result, { verified: true, duplicate: false });
  assert.match(statements[0].query, /status = 'initiated'/);
  assert.match(statements[0].query, /expires_at > now\(\)/);
  assert.match(statements[0].query, /amount_minor = \?/);
  assert.match(statements[0].query, /currency = \?/);
  assert.deepEqual(statements[0].values.slice(-2), [10, "USD"]);
});

test("same transaction replay is idempotent but different transaction is rejected", async () => {
  let calls = 0;
  const sql = async () => {
    calls++;
    if (calls === 1) return [];
    return [{ status: "successful", transactionId: "123456789" }];
  };
  const repository = createFlutterwaveLiveTestRepository(sql);
  const replay = await repository.markSuccessful({ reference: makeTestReference(), transactionId: "123456789" });
  assert.deepEqual(replay, { verified: true, duplicate: true });
  calls = 0;
  const sqlDifferent = async () => {
    calls++;
    if (calls === 1) return [];
    return [{ status: "successful", transactionId: "other-tx" }];
  };
  const rejected = await createFlutterwaveLiveTestRepository(sqlDifferent)
    .markSuccessful({ reference: makeTestReference(), transactionId: "123456789" });
  assert.deepEqual(rejected, { verified: false, duplicate: false });
});

test("owner status query reads the single test ledger row without customer PII", async () => {
  let query = "";
  const repository = createFlutterwaveLiveTestRepository(async strings => {
    query = strings.join(" ");
    return [{ reference: "nxflt-0123456789abcdef0123456789abcdef", amountMinor: 10, currency: "USD", status: "successful" }];
  });
  const result = await repository.findLatest();
  assert.equal(result.status, "successful");
  assert.equal(result.amountMinor, 10);
  assert.equal(result.currency, "USD");
  assert.match(query, /ORDER BY created_at DESC LIMIT 1/);
  assert.doesNotMatch(query, /customer_email/);
});
