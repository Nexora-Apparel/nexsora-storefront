"use strict";

/**
 * Read-only operational view of transactional order-email exceptions.
 * A sending row older than the provider idempotency window is classified as
 * uncertain; it is never automatically re-queued because delivery may have
 * succeeded remotely even if the local acknowledgement was lost.
 */
async function listOrderNotificationExceptions({ sql, limit = 50 }) {
  const batchSize = Math.max(1, Math.min(100, Number.isInteger(limit) ? limit : 50));
  const rows = await sql`
    SELECT n.event_key, n.order_id, o.order_number, n.event_type,
      CASE
        WHEN n.status = 'sending'
          AND n.updated_at < now() - interval '23 hours' THEN 'uncertain'
        WHEN n.status = 'failed' THEN 'failed'
        ELSE 'retryable'
      END AS exception_type,
      n.status, n.attempts, n.next_attempt_at, n.provider_message_id,
      n.last_error, n.created_at, n.updated_at
    FROM order_email_notifications n
    JOIN orders o ON o.id = n.order_id
    WHERE (
      (n.status = 'sending' AND n.updated_at < now() - interval '23 hours')
      OR (n.status = 'failed' AND n.attempts < 5)
      OR (n.status = 'pending' AND n.attempts < 5)
    )
    ORDER BY
      CASE WHEN n.status = 'sending' THEN 0 ELSE 1 END,
      n.updated_at ASC
    LIMIT ${batchSize}
  `;
  return rows;
}

module.exports = { listOrderNotificationExceptions };
