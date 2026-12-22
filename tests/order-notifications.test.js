"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildOrderEmail,
  sendResendEmail,
  isValidEmail
} = require("../lib/email/order-notifications");

const order = {
  id: "order-123",
  order_number: "NXS-2026-0001",
  customer_name: "Amina",
  customer_email: "customer@example.com",
  payment_verified_at: "2026-12-22T10:00:00.000Z",
  status: "paid",
  fulfillment_carrier: null,
  tracking_number: null
};

test("order confirmation contains a tracking link and plain-text alternative", () => {
  const email = buildOrderEmail({ event: "order_confirmation", order });
  assert.equal(email.from, "NEXSORA Orders <orders@notifications.shopnexsora.store>");
  assert.equal(email.replyTo, "hello@shopnexsora.store");
  assert.match(email.subject, /NXS-2026-0001/);
  assert.match(email.html, /Your order is confirmed/);
  assert.match(email.html, /track-order\/\?order=NXS-2026-0001/);
  assert.match(email.text, /Track your order:/);
});

test("customer-controlled fields are HTML escaped", () => {
  const email = buildOrderEmail({
    event: "order_confirmation",
    order: { ...order, customer_name: '<img src=x onerror="alert(1)">' }
  });
  assert.doesNotMatch(email.html, /<img src=x/);
  assert.match(email.html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
});

test("shipment notification includes carrier and tracking number", () => {
  const email = buildOrderEmail({
    event: "shipment_dispatched",
    order: { ...order, fulfillment_carrier: "DHL", tracking_number: "TRACK-123" }
  });
  assert.match(email.subject, /on its way/);
  assert.match(email.text, /Carrier: DHL/);
  assert.match(email.text, /Tracking number: TRACK-123/);
});

test("unsupported notification event is rejected", () => {
  assert.throws(() => buildOrderEmail({ event: "payment_failed", order }), /unsupported_order_email_event/);
});

test("email validation rejects malformed addresses", () => {
  assert.equal(isValidEmail("customer@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidEmail("customer@"), false);
});

test("email delivery is fail-closed when the feature flag is disabled", async () => {
  let calls = 0;
  const result = await sendResendEmail({
    to: "delivered@resend.dev",
    content: buildOrderEmail({ event: "order_confirmation", order }),
    env: { NEXSORA_EMAIL_ENABLED: "false" },
    fetchImpl: async () => { calls++; throw new Error("must_not_send"); }
  });
  assert.deepEqual(result, { sent: false, reason: "disabled" });
  assert.equal(calls, 0);
});

test("Resend request includes idempotency key and both HTML and text", async () => {
  let request;
  const result = await sendResendEmail({
    to: "delivered@resend.dev",
    content: buildOrderEmail({ event: "order_confirmation", order }),
    idempotencyKey: "nexsora-test-order-confirmation",
    env: { NEXSORA_EMAIL_ENABLED: "true", RESEND_API_KEY: "re_test_only" },
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ id: "email-test-id" }) };
    }
  });
  assert.equal(result.sent, true);
  assert.equal(result.messageId, "email-test-id");
  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.options.method, "POST");
  assert.equal(request.options.headers.Authorization, "Bearer re_test_only");
  assert.equal(request.options.headers["Idempotency-Key"], "nexsora-test-order-confirmation");
  const body = JSON.parse(request.options.body);
  assert.deepEqual(body.to, ["delivered@resend.dev"]);
  assert.match(body.html, /Your order is confirmed/);
  assert.match(body.text, /Track your order:/);
});

test("Resend HTTP errors are surfaced without exposing response content", async () => {
  await assert.rejects(sendResendEmail({
    to: "delivered@resend.dev",
    content: buildOrderEmail({ event: "order_confirmation", order }),
    env: { NEXSORA_EMAIL_ENABLED: "true", RESEND_API_KEY: "re_test_only" },
    fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ message: "private provider detail" }) })
  }), /resend_request_failed_401/);
});
