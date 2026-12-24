"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildOrderEmail, sendResendEmail, escapeHtml, isValidEmail,
  processDueOrderNotifications
} = require("../lib/email/order-notifications");

const order = {
  order_number: "NX-10482",
  customer_name: "<Buyer>",
  fulfillment_carrier: "DHL",
  tracking_number: "TRK-123"
};

test("order email content is event-specific and contains no supplier/internal fields", () => {
  const email = buildOrderEmail({ event: "shipment_dispatched", order });
  assert.match(email.subject, /NX-10482/);
  assert.match(email.text, /DHL/);
  assert.match(email.text, /TRK-123/);
  assert.doesNotMatch(email.text, /supplier|internal/i);
  assert.match(email.html, /&lt;Buyer&gt;/);
  assert.match(email.html, /https:\/\/nexsora-storefront-7hxvlxfx2-nexora-apparel\.vercel\.app\/track-order\/\?order=NX-10482/);
  assert.doesNotMatch(email.html, /shopnexsora\.store/);
  assert.match(email.text, /nexsora-storefront-7hxvlxfx2-nexora-apparel\.vercel\.app\/track-order/);
  assert.equal(email.replyTo, "hello@shopnexsora.store");
  assert.match(email.from, /orders@notifications\.shopnexsora\.store/);
});

test("email template rejects unknown lifecycle events", () => {
  assert.throws(() => buildOrderEmail({ event: "marketing", order }), /unsupported_order_email_event/);
});

test("HTML escaping encodes customer-controlled text", () => {
  assert.equal(escapeHtml("<script>"), "&lt;script&gt;");
});

test("checkout email validation accepts normal addresses and rejects malformed values", () => {
  assert.equal(isValidEmail("buyer@example.com"), true);
  assert.equal(isValidEmail("buyer.s@example.co.uk"), true);
  assert.equal(isValidEmail("buyer example.com"), false);
  assert.equal(isValidEmail("buyer@"), false);
  assert.equal(isValidEmail("buyer name@example.com"), false);
});

test("Resend sending is disabled by default and makes no network request", async () => {
  let calls = 0;
  const result = await sendResendEmail({
    to: "buyer@example.com",
    content: buildOrderEmail({ event: "order_confirmation", order }),
    env: {},
    fetchImpl: async () => { calls++; throw new Error("must_not_call"); }
  });
  assert.deepEqual(result, { sent: false, reason: "disabled" });
  assert.equal(calls, 0);
});

test("retry worker is disabled by default and does not query the database", async () => {
  let calls = 0;
  const result = await processDueOrderNotifications({
    sql: async () => { calls++; throw new Error("must_not_query"); },
    env: {}
  });
  assert.deepEqual(result, { processed: 0, sent: 0, failed: 0, skipped: 0, reason: "disabled" });
  assert.equal(calls, 0);
});

test("Resend adapter sends the configured transactional payload with a stable idempotency key", async () => {
  let request;
  const result = await sendResendEmail({
    to: "buyer@example.com",
    content: buildOrderEmail({ event: "order_confirmation", order }),
    idempotencyKey: "nexsora-order-123:order_confirmation",
    env: { NEXSORA_EMAIL_ENABLED: "true", RESEND_API_KEY: "re_test" },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ id: "email_123" }) };
    }
  });
  assert.equal(result.messageId, "email_123");
  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.options.headers.Authorization, "Bearer re_test");
  assert.equal(request.options.headers["Idempotency-Key"], "nexsora-order-123:order_confirmation");
  const body = JSON.parse(request.options.body);
  assert.deepEqual(body.to, ["buyer@example.com"]);
  assert.equal(body.reply_to, "hello@shopnexsora.store");
});

test("replayed order notifications are claimed once and sent once", async () => {
  const state = { status: null, attempts: 0, sends: 0 };
  const paidOrder = {
    id: "order-123",
    order_number: "NX-10482",
    customer_email: "buyer@example.com",
    customer_name: "Buyer",
    payment_verified_at: new Date().toISOString(),
    status: "paid",
    fulfillment_carrier: null,
    tracking_number: null
  };
  const sql = async (parts) => {
    const query = parts.join(" ");
    if (query.includes("FROM orders")) return [paidOrder];
    if (query.includes("INSERT INTO order_email_notifications")) {
      if (state.status === null) state.status = "pending";
      return [];
    }
    if (query.includes("SET status = 'sending'")) {
      if (state.status === "sent" || state.status === "sending") return [];
      state.status = "sending";
      state.attempts += 1;
      return [{ attempts: state.attempts }];
    }
    if (query.includes("SET status = 'sent'")) {
      state.status = "sent";
      return [];
    }
    throw new Error("unexpected_sql_statement");
  };
  const fetchImpl = async () => {
    state.sends += 1;
    return { ok: true, json: async () => ({ id: "email-once" }) };
  };
  const args = {
    sql,
    orderId: paidOrder.id,
    event: "order_confirmation",
    env: { NEXSORA_EMAIL_ENABLED: "true", RESEND_API_KEY: "re_test" },
    fetchImpl
  };

  const first = await require("../lib/email/order-notifications").deliverOrderNotification(args);
  const replay = await require("../lib/email/order-notifications").deliverOrderNotification(args);

  assert.equal(first.sent, true);
  assert.equal(replay.sent, false);
  assert.equal(replay.reason, "already_processed_or_retry_not_due");
  assert.equal(state.sends, 1);
  assert.equal(state.status, "sent");
  assert.equal(state.attempts, 1);
});
