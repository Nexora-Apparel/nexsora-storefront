"use strict";

const { randomUUID } = require("node:crypto");
const TEST_AMOUNT_MINOR = 10;
const TEST_CURRENCY = "USD";
const TEST_REFERENCE_PREFIX = "nxflt-";
const TEST_TTL_MINUTES = 15;

function isTestReference(value) {
  return typeof value === "string" && value.startsWith(TEST_REFERENCE_PREFIX) &&
    /^[a-zA-Z0-9_-]{20,80}$/.test(value);
}
function makeTestReference() {
  return TEST_REFERENCE_PREFIX + randomUUID().replace(/-/g, "");
}

function createFlutterwaveLiveTestRepository(sql) {
  if (typeof sql !== "function") throw new TypeError("A Neon SQL client is required");
  return {
    async create({ reference, email }) {
      if (!isTestReference(reference)) throw new TypeError("Invalid test payment reference");
      if (typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
        throw new TypeError("A valid email is required");
      }
      const rows = await sql`
        INSERT INTO flutterwave_live_test_payments
          (provider_reference, customer_email, amount_minor, currency, status, expires_at)
        VALUES (${reference}, ${email}, ${TEST_AMOUNT_MINOR}, ${TEST_CURRENCY}, 'created',
          now() + (${TEST_TTL_MINUTES} * interval '1 minute'))
        RETURNING id, provider_reference AS "reference", customer_email AS "email",
          amount_minor AS "amountMinor", currency, status, expires_at AS "expiresAt"
      `;
      return rows[0] || null;
    },
    async findLatest() {
      const rows = await sql`
        SELECT provider_reference AS "reference", amount_minor AS "amountMinor",
          currency, status, expires_at AS "expiresAt", created_at AS "createdAt",
          verified_at AS "verifiedAt"
        FROM flutterwave_live_test_payments
        ORDER BY created_at DESC LIMIT 1
      `;
      return rows[0] || null;
    },
    async findByReference(reference) {
      const rows = await sql`
        SELECT id, provider_reference AS "reference", provider_transaction_id AS "transactionId",
          customer_email AS "email", amount_minor AS "amountMinor", currency, status,
          checkout_url AS "checkoutUrl", expires_at AS "expiresAt"
        FROM flutterwave_live_test_payments WHERE provider_reference = ${reference} LIMIT 1
      `;
      return rows[0] || null;
    },
    async markInitiated(reference, checkoutUrl) {
      const rows = await sql`
        UPDATE flutterwave_live_test_payments
        SET status = 'initiated', checkout_url = ${checkoutUrl}, initiated_at = now(), updated_at = now()
        WHERE provider_reference = ${reference} AND status = 'created' AND expires_at > now()
        RETURNING id
      `;
      return rows.length === 1;
    },
    async markSuccessful({ reference, transactionId }) {
      const rows = await sql`
        UPDATE flutterwave_live_test_payments
        SET status = 'successful', provider_transaction_id = ${transactionId},
            verified_at = now(), updated_at = now()
        WHERE provider_reference = ${reference} AND status = 'initiated'
          AND expires_at > now() AND amount_minor = ${TEST_AMOUNT_MINOR}
          AND currency = ${TEST_CURRENCY}
        RETURNING id
      `;
      if (rows.length === 1) return { verified: true, duplicate: false };
      const existing = await this.findByReference(reference);
      if (existing?.status === "successful" && existing.transactionId === String(transactionId)) {
        return { verified: true, duplicate: true };
      }
      return { verified: false, duplicate: false };
    },
    async markFailed(reference) {
      const rows = await sql`
        UPDATE flutterwave_live_test_payments
        SET status = 'failed', updated_at = now()
        WHERE provider_reference = ${reference} AND status IN ('created', 'initiated')
        RETURNING id
      `;
      return rows.length === 1;
    },
    async expire(reference) {
      const rows = await sql`
        UPDATE flutterwave_live_test_payments SET status = 'expired', updated_at = now()
        WHERE provider_reference = ${reference}
          AND status IN ('created', 'initiated') AND expires_at <= now()
        RETURNING id
      `;
      return rows.length === 1;
    }
  };
}

module.exports = {
  TEST_AMOUNT_MINOR, TEST_CURRENCY, TEST_REFERENCE_PREFIX, TEST_TTL_MINUTES,
  isTestReference, makeTestReference, createFlutterwaveLiveTestRepository
};
