"use strict";

/**
 * Normalize supported Flutterwave v3 webhook shapes.
 *
 * Standard webhook: { event: "charge.completed", data: { status, tx_ref, id } }
 * Resend-hook shape observed in Preview: { "event.type": "CARD_TRANSACTION", status, txRef, id }
 *
 * This function only extracts event metadata and identifiers. The caller must
 * still verify the webhook secret hash and reconcile against Flutterwave's
 * transaction verification API before marking an order paid.
 */
function normalizeFlutterwaveV3Webhook(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;

  const data = body.data && typeof body.data === "object" && !Array.isArray(body.data)
    ? body.data
    : null;

  if (body.event === "charge.completed" && data?.status === "successful") {
    const reference = String(data.tx_ref || "");
    const transactionId = String(data.id || "");
    return reference && transactionId ? { reference, transactionId, shape: "standard" } : null;
  }

  if (body["event.type"] === "CARD_TRANSACTION" && body.status === "successful") {
    const reference = String(body.txRef || "");
    const transactionId = String(body.id || "");
    return reference && transactionId ? { reference, transactionId, shape: "flattened_resend" } : null;
  }

  return null;
}

module.exports = { normalizeFlutterwaveV3Webhook };
