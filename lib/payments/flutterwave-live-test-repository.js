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
        SELECT ${reference}, ${email}, ${TEST_AMOUNT_MINOR}, ${TEST_CURRENCY}, 'created',
          now() + (${TEST_TTL_MINUTES} * interval '1 minute')
        WHERE
          (SELECT count(*) FROM flutterwave_live_test_payments) = 0
          OR (
            (SELECT count(*) FROM flutterwave_live_test_payments) = 1
            AND EXISTS (
              SELECT 1 FROM flutterwave_live_test_payments
              WHERE status = 'failed'
                AND provider_lookup_status = 'not_found'
                AND provider_lookup_checked_at > created_at + interval '2 minutes'
                AND provider_lookup_checked_at > now() - interval '5 minutes'
            )
          )
        RETURNING id, provider_reference AS "reference", customer_email AS "email",
          amount_minor AS "amountMinor", currency, status, expires_at AS "expiresAt"
      `;
      return rows[0] || null;
    },
    async findLatest() {
      const rows = await sql`
        SELECT provider_reference AS "reference", amount_minor AS "amountMinor",
          currency, status, expires_at AS "expiresAt", created_at AS "createdAt",
          verified_at AS "verifiedAt", provider_lookup_status AS "providerLookupStatus",
          provider_lookup_checked_at AS "providerLookupCheckedAt"
        FROM flutterwave_live_test_payments
        ORDER BY created_at DESC LIMIT 1
      `;
      return rows[0] || null;
    },
    async findByReference(reference) {
      const rows = await sql`
        SELECT id, provider_reference AS "reference", provider_transaction_id AS "transactionId",
          customer_email AS "email", amount_minor AS "amountMinor", currency, status,
          checkout_url AS "checkoutUrl", expires_at AS "expiresAt",
          provider_lookup_status AS "providerLookupStatus",
          provider_lookup_checked_at AS "providerLookupCheckedAt"
        FROM flutterwave_live_test_payments WHERE provider_reference = ${reference} LIMIT 1
      `;
      return rows[0] || null;
    },
    async recordProviderLookup(reference, status) {
      if (!["not_found", "found"].includes(status)) throw new TypeError("Invalid provider lookup status");
      const rows = await sql`
        UPDATE flutterwave_live_test_payments
        SET provider_lookup_status = ${status}, provider_lookup_checked_at = now(), updated_at = now()
        WHERE provider_reference = ${reference} AND status = 'failed'
        RETURNING id
      `;
      return rows.length === 1;
    },
    async markReconciledSuccessful({ reference, transactionId }) {
      if (!/^\d{1,30}$/.test(String(transactionId || ""))) {
        throw new TypeError("A valid Flutterwave transaction ID is required");
      }
      const rows = await sql`
        UPDATE flutterwave_live_test_payments
        SET status = 'successful', provider_transaction_id = ${String(transactionId)},
            verified_at = now(), updated_at = now()
        WHERE provider_reference = ${reference} AND status = 'failed'
          AND provider_lookup_status = 'found'
          AND amount_minor = ${TEST_AMOUNT_MINOR} AND currency = ${TEST_CURRENCY}
        RETURNING id
      `;
      return rows.length === 1;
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
