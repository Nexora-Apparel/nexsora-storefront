"use strict";

async function updateSupportThreadStatus({ sql, adminId, threadId, status }) {
  const rows = await sql`
    WITH updated AS (
      UPDATE support_threads
      SET status = ${status}::support_thread_status, updated_at = now()
      WHERE id = ${threadId}
      RETURNING id, status::text AS status, updated_at
    ),
    audited AS (
      INSERT INTO audit_events(actor_admin_id, action, entity_type, entity_id, metadata)
      SELECT ${adminId}, 'support_thread_status_updated', 'support_thread', id,
        ${JSON.stringify({ status })}::jsonb
      FROM updated
      RETURNING id
    )
    SELECT updated.* FROM updated JOIN audited ON true
  `;
  return rows[0] || null;
}

async function saveSupportReplyDraft({ sql, adminId, threadId, message }) {
  const rows = await sql`
    WITH target_thread AS MATERIALIZED (
      SELECT id FROM support_threads WHERE id = ${threadId} FOR UPDATE
    ),
    inserted AS (
      INSERT INTO support_messages(thread_id, direction, body)
      SELECT id, 'outbound', ${message} FROM target_thread
      RETURNING id, thread_id, direction::text AS direction, body, sent_at, created_at
    ),
    touched AS (
      UPDATE support_threads
      SET updated_at = now()
      WHERE id = ${threadId} AND EXISTS (SELECT 1 FROM inserted)
      RETURNING id
    ),
    audited AS (
      INSERT INTO audit_events(actor_admin_id, action, entity_type, entity_id, metadata)
      SELECT ${adminId}, 'support_reply_drafted', 'support_thread', thread_id,
        jsonb_build_object('message_id', inserted.id)
      FROM inserted JOIN touched ON touched.id = inserted.thread_id
      RETURNING id
    )
    SELECT inserted.id, inserted.direction, inserted.body, inserted.sent_at, inserted.created_at
    FROM inserted
    JOIN touched ON touched.id = inserted.thread_id
    JOIN audited ON true
  `;
  return rows[0] || null;
}

async function markSupportReplySent({ sql, adminId, threadId, messageId }) {
  const rows = await sql`
    WITH updated_message AS (
      UPDATE support_messages
      SET sent_at = now()
      WHERE id = ${messageId} AND thread_id = ${threadId}
        AND direction = 'outbound' AND sent_at IS NULL
      RETURNING id, thread_id, sent_at
    ),
    updated_thread AS (
      UPDATE support_threads
      SET status = 'waiting', updated_at = now()
      WHERE id = ${threadId}
        AND EXISTS (SELECT 1 FROM updated_message)
      RETURNING id
    ),
    audited AS (
      INSERT INTO audit_events(actor_admin_id, action, entity_type, entity_id, metadata)
      SELECT ${adminId}, 'support_reply_marked_sent', 'support_thread', thread_id,
        jsonb_build_object('message_id', id)
      FROM updated_message
      JOIN updated_thread ON updated_thread.id = updated_message.thread_id
      RETURNING id
    )
    SELECT updated_message.id, updated_message.sent_at
    FROM updated_message
    JOIN updated_thread ON updated_thread.id = updated_message.thread_id
    JOIN audited ON true
  `;
  return rows[0] || null;
}

module.exports = {
  updateSupportThreadStatus,
  saveSupportReplyDraft,
  markSupportReplySent
};
