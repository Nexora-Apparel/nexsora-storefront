"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { buildOrderEmail } = require("../lib/email/order-notifications");

test("order emails link to the canonical NEXSORA production tracking page", () => {
  const email = buildOrderEmail({
    event: "order_confirmation",
    order: {
      id: "test-order",
      order_number: "NX-TEST-123",
      customer_name: "Test Customer",
      customer_email: "customer@example.com"
    }
  });

  const expected = "https://shopnexsora.store/track-order/?order=NX-TEST-123";
  assert.ok(email.html.includes(expected), "HTML email should use the production tracking URL");
  assert.ok(email.text.includes(expected), "Plain-text email should use the production tracking URL");
  assert.ok(!email.html.includes("nexsora-storefront-7hxvlxfx2-nexora-apparel.vercel.app"));
  assert.ok(!email.text.includes("nexsora-storefront-7hxvlxfx2-nexora-apparel.vercel.app"));
});
