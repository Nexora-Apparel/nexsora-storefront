"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildOrderEmail, sendResendEmail, escapeHtml } = require("../lib/email/order-notifications");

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
  assert.equal(email.replyTo, "hello@shopnexsora.store");
  assert.match(email.from, /orders@notifications\.shopnexora\.store/);
});

test("email template rejects unknown lifecycle events", () => {
  assert.throws(() => buildOrderEmail({ event: "marketing", order }), /unsupported_order_email_event/);
});

test("HTML escaping encodes customer-controlled text", () => {
  assert.equal(escapeHtml("<script>"&'</script>"), "&lt;script&gt;&quot;&amp;&#39;&lt;/script&gt;");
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

test("Resend adapter sends the configured transactional payload", async () => {
  let request;
  const result = await sendResendEmail({
    to: "buyer@example.com",
    content: buildOrderEmail({ event: "order_confirmation", order }),
    env: { NEXSORA_EMAIL_ENABLED: "true", RESEND_API_KEY: "re_test" },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ id: "email_123" }) };
    }
  });
  assert.equal(result.messageId, "email_123");
  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.options.headers.Authorization, "Bearer re_test");
  const body = JSON.parse(request.options.body);
  assert.deepEqual(body.to, ["buyer@example.com"]);
  assert.equal(body.reply_to, "hello@shopnexora.store");
});
