"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "../src/faq-checkout-status.js"), "utf8");

async function renderFaqStatus({ ok = true, data = {}, error = false } = {}) {
  const selectors = [
    "#faq-order-status",
    "#faq-payment-status",
    "#faq-confirmation-status"
  ];
  const nodes = Object.fromEntries(selectors.map((selector) => [selector, { textContent: "" }]));
  const context = {
    document: { querySelector: (selector) => nodes[selector] || null },
    fetch: async () => {
      if (error) throw new Error("network_failure");
      return { ok, json: async () => data };
    }
  };
  await vm.runInNewContext(source, context);
  return nodes;
}

test("FAQ clearly labels Preview checkout and sandbox-only payment methods", async () => {
  const nodes = await renderFaqStatus({
    data: {
      testMode: true,
      canSubmitOrder: true,
      emailEnabled: false,
      providers: [
        { label: "Paystack", enabled: true, currencies: ["NGN"] },
        { label: "Flutterwave", enabled: true, currencies: ["USD"] }
      ]
    }
  });
  assert.match(nodes["#faq-order-status"].textContent, /non-production preview/i);
  assert.match(nodes["#faq-order-status"].textContent, /sandbox test payments/i);
  assert.match(nodes["#faq-payment-status"].textContent, /Paystack \(NGN\)/);
  assert.match(nodes["#faq-payment-status"].textContent, /Flutterwave \(USD\)/);
  assert.match(nodes["#faq-confirmation-status"].textContent, /email is disabled/i);
});

test("FAQ keeps live checkout closed when the runtime release gate is closed", async () => {
  const nodes = await renderFaqStatus({
    data: {
      testMode: false,
      canSubmitOrder: false,
      emailEnabled: false,
      providers: []
    }
  });
  assert.match(nodes["#faq-order-status"].textContent, /not currently enabled for live customer orders/i);
  assert.match(nodes["#faq-payment-status"].textContent, /not yet active for live customer checkout/i);
  assert.match(nodes["#faq-confirmation-status"].textContent, /will be enabled before customer checkout opens/i);
});

test("FAQ falls back to safe payment guidance when checkout status cannot be fetched", async () => {
  const nodes = await renderFaqStatus({ error: true });
  assert.match(nodes["#faq-order-status"].textContent, /availability is being checked/i);
  assert.match(nodes["#faq-order-status"].textContent, /Do not send payment/i);
  assert.match(nodes["#faq-payment-status"].textContent, /shown clearly before payment/i);
  assert.match(nodes["#faq-confirmation-status"].textContent, /hello@shopnexsora.store/);
});

test("customer-facing FAQ and clean-database policy seed both state the 1–14 day delivery estimate", () => {
  const faqHtml = fs.readFileSync(path.join(__dirname, "../faq/index.html"), "utf8");
  const policySeed = fs.readFileSync(path.join(__dirname, "../database/migrations/0019_seed_default_store_policies.sql"), "utf8");
  assert.match(faqHtml, /standard delivery estimate is 1–14 days/i);
  assert.match(policySeed, /standard delivery estimate is 1–14 days/i);
  assert.doesNotMatch(faqHtml, /1–7 days/i);
  assert.doesNotMatch(policySeed, /1–7 days/i);
});

test("FAQ shipping and returns answers stay aligned with the customer policy", () => {
  const faqHtml = fs.readFileSync(path.join(__dirname, "../faq/index.html"), "utf8");
  assert.match(faqHtml, /standard delivery estimate is 1–14 days/i);
  assert.match(faqHtml, /customers are responsible for return shipping costs/i);
  assert.doesNotMatch(faqHtml, /we will arrange or cover reasonable return shipping/i);
  assert.doesNotMatch(faqHtml, /1–7 days/i);
});
