"use strict";

const { createHash } = require("node:crypto");

function fingerprint(value) {
  if (typeof value !== "string" || !value) return null;
  return createHash("sha256").update(value, "utf8").digest("hex").slice(0, 16);
}

function logWebhookEvent(event, details = {}) {
  const record = {
    event,
    provider: ["paystack", "flutterwave"].includes(details.provider) ? details.provider : "unknown",
    referenceFingerprint: fingerprint(details.reference),
    transactionFingerprint: fingerprint(details.transactionId),
    outcome: typeof details.outcome === "string" ? details.outcome : undefined,
    duplicate: typeof details.duplicate === "boolean" ? details.duplicate : undefined,
    reason: typeof details.reason === "string" ? details.reason : undefined,
    providerEvent: typeof details.providerEvent === "string" ? details.providerEvent.slice(0, 64) : undefined,
    providerStatus: typeof details.providerStatus === "string" ? details.providerStatus.slice(0, 32) : undefined,
    payloadKeys: Array.isArray(details.payloadKeys) ? details.payloadKeys.filter((key) => typeof key === "string" && /^[a-zA-Z0-9_]{1,40}$/.test(key)).slice(0, 20) : undefined,
    dataKeys: Array.isArray(details.dataKeys) ? details.dataKeys.filter((key) => typeof key === "string" && /^[a-zA-Z0-9_]{1,40}$/.test(key)).slice(0, 20) : undefined
  };
  for (const key of Object.keys(record)) {
    if (record[key] === undefined || record[key] === null) delete record[key];
  }
  console.info("payment_webhook", record);
}

module.exports = { fingerprint, logWebhookEvent };
