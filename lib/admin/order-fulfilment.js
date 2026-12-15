"use strict";

async function saveFulfilmentUpdate({
  sql, adminId, id, expectedStatus, nextStatus,
  supplierRef, carrier, tracking, trackingUrl, notes
}) {
  const rows = await sql`
    WITH updated AS (
      UPDATE orders SET
        status = CASE WHEN ${nextStatus || null} IS NULL THEN status ELSE ${nextStatus || null}::order_status END,
        supplier_order_reference = CASE WHEN ${supplierRef !== null} THEN NULLIF(${supplierRef || ""}, '') ELSE supplier_order_reference END,
        fulfillment_carrier = CASE WHEN ${carrier !== null} THEN NULLIF(${carrier || ""}, '') ELSE fulfillment_carrier END,
        tracking_number = CASE WHEN ${tracking !== null} THEN NULLIF(${tracking || ""}, '') ELSE tracking_number END,
        tracking_url = CASE WHEN ${trackingUrl !== null} THEN NULLIF(${trackingUrl || ""}, '') ELSE tracking_url END,
        fulfillment_notes = CASE WHEN ${notes !== null} THEN NULLIF(${notes || ""}, '') ELSE fulfillment_notes END,
        shipped_at = CASE WHEN ${nextStatus} = 'shipped' THEN now() ELSE shipped_at END,
        delivered_at = CASE WHEN ${nextStatus} = 'delivered' THEN now() ELSE delivered_at END,
        updated_at = now()
      WHERE id = ${id}
        AND payment_verified_at IS NOT NULL
        AND status::text = ${expectedStatus}
      RETURNING id, order_number, status, supplier_order_reference,
        fulfillment_carrier, tracking_number, tracking_url, fulfillment_notes,
        shipped_at, delivered_at, updated_at
    ),
    audited AS (
      INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
      SELECT ${adminId}, 'manual_fulfilment_updated', 'order', id,
        ${JSON.stringify({
          status: nextStatus || null,
          supplierReferenceChanged: supplierRef !== null,
          trackingChanged: carrier !== null || tracking !== null || trackingUrl !== null
        })}::jsonb
      FROM updated
      RETURNING entity_id
    )
    SELECT updated.* FROM updated
    INNER JOIN audited ON audited.entity_id = updated.id
  `;
  return rows[0] || null;
}

module.exports = { saveFulfilmentUpdate };
