"use strict";

const SENDER = "NEXSORA Orders <orders@notifications.shopnexsora.store>";
const REPLY_TO = "hello@shopnexsora.store";
const TRACKING_BASE = "https://nexsora-storefront-7hxvlxfx2-nexora-apparel.vercel.app/track-order/";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function buildOrderEmail({ event, order }) {
  const orderNumber = String(order.order_number || "");
  const name = String(order.customer_name || "there");
  const trackingUrl = TRACKING_BASE + "?order=" + encodeURIComponent(orderNumber);
  const greeting = "Hello " + name + ",";
  let subject;
  let headline;
  let message;

  if (event === "order_confirmation") {
    subject = "We've received your NEXSORA order — " + orderNumber;
    headline = "Your order is confirmed";
    message = "Your payment has been verified and your order is now being prepared.";
  } else if (event === "shipment_dispatched") {
    subject = "Your NEXSORA order is on its way — " + orderNumber;
    headline = "Your order has shipped";
    message = "Your order has been dispatched."
      + (order.fulfillment_carrier ? " Carrier: " + order.fulfillment_carrier + "." : "")
      + (order.tracking_number ? " Tracking number: " + order.tracking_number + "." : "");
  } else if (event === "delivery_confirmed") {
    subject = "Your NEXSORA order has been delivered — " + orderNumber;
    headline = "Your order has been delivered";
    message = "Our records show that your order has been marked as delivered.";
  } else {
    throw new Error("unsupported_order_email_event");
  }

  const safeName = escapeHtml(name);
  const safeHeadline = escapeHtml(headline);
  const safeMessage = escapeHtml(message);
  const safeOrderNumber = escapeHtml(orderNumber);
  const html = '<div style="font-family:Arial,sans-serif;line-height:1.6;color:#202020;max-width:600px;margin:auto">'
    + '<h2 style="letter-spacing:2px">NEXSORA</h2><p>Hello ' + safeName + ',</p>'
    + '<h1>' + safeHeadline + '</h1><p>' + safeMessage + '</p>'
    + '<p><strong>Order:</strong> ' + safeOrderNumber + '</p>'
    + '<p><a href="' + escapeHtml(trackingUrl) + '">View your order status</a></p>'
    + '<p>Questions? Reply directly to this email.</p>'
    + '<p>Thank you for shopping with NEXSORA.</p></div>';
  const text = greeting + "\n\n" + headline + "\n" + message
    + "\nOrder: " + orderNumber + "\nTrack your order: " + trackingUrl
    + "\n\nQuestions? Reply directly to this email.\nNEXSORA";
  return { from: SENDER, replyTo: REPLY_TO, subject, html, text };
}

async function sendResendEmail({ to, content, idempotencyKey, env = process.env, fetchImpl = globalThis.fetch }) {
  if (env.NEXSORA_EMAIL_ENABLED !== "true") return { sent: false, reason: "disabled" };
  const apiKey = String(env.RESEND_API_KEY || "");
  if (!apiKey) throw new Error("resend_api_key_missing");
  if (typeof fetchImpl !== "function") throw new Error("fetch_unavailable");
  const headers = { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" };
  if (idempotencyKey) headers["Idempotency-Key"] = String(idempotencyKey).slice(0, 256);
  const response = await fetchImpl("https://api.resend.com/emails", {
    method: "POST",
    headers,
    body: JSON.stringify({
      from: content.from,
      to: [to],
      reply_to: content.replyTo,
      subject: content.subject,
      html: content.html,
      text: content.text
    }),
    signal: AbortSignal.timeout(10000)
  });
  let payload = {};
  try { payload = await response.json(); } catch {}
  if (!response.ok) throw new Error("resend_request_failed_" + response.status);
  return { sent: true, messageId: String(payload.id || "") };
}

async function deliverOrderNotification({ sql, orderId, event, env = process.env, fetchImpl }) {
  if (env.NEXSORA_EMAIL_ENABLED !== "true") return { sent: false, reason: "disabled" };
  if (!["order_confirmation", "shipment_dispatched", "delivery_confirmed"].includes(event)) {
    throw new Error("unsupported_order_email_event");
  }
  const rows = await sql`
    SELECT id, order_number, customer_email, customer_name, payment_verified_at,
      status::text AS status, fulfillment_carrier, tracking_number
    FROM orders WHERE id = ${orderId} LIMIT 1
  `;
  const order = rows[0];
  if (!order || !order.payment_verified_at) return { sent: false, reason: "order_not_paid" };
  if (event === "shipment_dispatched" &&
      (order.status !== "shipped" || !order.fulfillment_carrier || !order.tracking_number)) {
    return { sent: false, reason: "shipment_details_incomplete" };
  }
  if (event === "delivery_confirmed" && order.status !== "delivered") {
    return { sent: false, reason: "order_not_delivered" };
  }
  const to = String(order.customer_email || "").trim().toLowerCase();
  if (!isValidEmail(to)) return { sent: false, reason: "customer_email_invalid" };

  const eventKey = String(order.id) + ":" + event;
  await sql`
    INSERT INTO order_email_notifications (event_key, order_id, event_type, recipient, status)
    VALUES (${eventKey}, ${order.id}, ${event}, ${to}, 'pending')
    ON CONFLICT (event_key) DO NOTHING
  `;
  const claimed = await sql`
    UPDATE order_email_notifications
    SET status = 'sending', attempts = attempts + 1, updated_at = now()
    WHERE event_key = ${eventKey}
      AND attempts < 5
      AND next_attempt_at <= now()
      AND (
        status IN ('pending', 'failed')
        OR (status = 'sending'
          AND updated_at < now() - interval '10 minutes'
          AND updated_at > now() - interval '23 hours')
      )
    RETURNING attempts
  `;
  if (!claimed.length) return { sent: false, reason: "already_processed_or_retry_not_due" };

  try {
    const result = await sendResendEmail({
      to,
      content: buildOrderEmail({ event, order }),
      idempotencyKey: "nexsora-" + eventKey,
      env,
      fetchImpl
    });
    if (!result.sent) {
      await sql`UPDATE order_email_notifications SET status = 'pending', updated_at = now() WHERE event_key = ${eventKey}`;
      return result;
    }
    await sql`
      UPDATE order_email_notifications
      SET status = 'sent', provider_message_id = ${result.messageId || null},
        sent_at = now(), last_error = NULL, updated_at = now()
      WHERE event_key = ${eventKey}
    `;
    return result;
  } catch (error) {
    await sql`
      UPDATE order_email_notifications
      SET status = 'failed', last_error = ${String(error?.message || "email_send_failed").slice(0, 180)},
        next_attempt_at = now() + (LEAST(attempts, 4) * interval '5 minutes'),
        updated_at = now()
      WHERE event_key = ${eventKey}
    `;
    return { sent: false, reason: "delivery_failed" };
  }
}

async function processDueOrderNotifications({ sql, env = process.env, fetchImpl, limit = 5 }) {
  if (env.NEXSORA_EMAIL_ENABLED !== "true") {
    return { processed: 0, sent: 0, failed: 0, skipped: 0, reason: "disabled" };
  }
  const batchSize = Math.max(1, Math.min(10, Number.isInteger(limit) ? limit : 5));
  const due = await sql`
    SELECT event_key, order_id, event_type
    FROM order_email_notifications
    WHERE attempts < 5
      AND next_attempt_at <= now()
      AND (
        status IN ('pending', 'failed')
        OR (status = 'sending'
          AND updated_at < now() - interval '10 minutes'
          AND updated_at > now() - interval '23 hours')
      )
    ORDER BY next_attempt_at ASC, created_at ASC
    LIMIT ${batchSize}
  `;
  const results = await Promise.all(due.map(row => deliverOrderNotification({
    sql, orderId: row.order_id, event: row.event_type, env, fetchImpl
  })));
  return {
    processed: results.length,
    sent: results.filter(result => result.sent).length,
    failed: results.filter(result => result.reason === "delivery_failed").length,
    skipped: results.filter(result => !result.sent && result.reason !== "delivery_failed").length
  };
}

module.exports = {
  buildOrderEmail, sendResendEmail, deliverOrderNotification,
  processDueOrderNotifications, escapeHtml, isValidEmail
};
