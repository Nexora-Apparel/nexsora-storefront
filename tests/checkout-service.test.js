"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { prepareCheckout, convertMinorWithRate } = require("../lib/payments/checkout-service");

const productId = "11111111-1111-4111-8111-111111111111";
const env = {
  NEXSORA_ORDER_CREATION_READY: "true",
  NEXSORA_CHECKOUT_READY: "true",
  FLW_SECRET_KEY: "test-secret",
  FLUTTERWAVE_USD_ENABLED: "true",
  FLUTTERWAVE_NGN_ENABLED: "true"
};
const body = {
  idempotencyKey: "checkout-session-123456",
  provider: "flutterwave",
  currency: "USD",
  items: [{ productId, variantId: null, quantity: 2, price: 1 }],
  customer: {
    email: "buyer@example.com",
    name: "Test Buyer",
    phone: "+2348012345678",
    shippingAddress: {
      line1: "12 Example Road", city: "Lagos", region: "Lagos",
      postalCode: "100001", countryCode: "NG", countryName: "Nigeria"
    }
  }
};
const catalogue = [{
  id: productId, name: "Test Product", slug: "test-product",
  publish_status: "published", stock_status: "in-stock",
  price_usd_cents: 1250, variants: []
}];
const policies = {
  quoteShipping: async () => ({ eligible: true, amountMinor: 0, currency: "USD", policyVersion: "shipping-v1" }),
  quoteTax: async () => ({ eligible: true, amountMinor: 0, currency: "USD", policyVersion: "tax-v1" })
};

test("checkout prices items from catalogue and persists only server-calculated totals", async () => {
  let saved;
  const repository = {
    getCatalogueRows: async ids => {
      assert.deepEqual(ids, [productId]);
      return catalogue;
    },
    createPendingOrder: async order => {
      saved = order;
      return { orderId: "order-1", paymentAttemptId: "attempt-1", providerReference: "nxf-12345678" };
    }
  };
  const result = await prepareCheckout({ body, env, repository, policies });
  assert.equal(result.amountMinor, 2500);
  assert.equal(result.currency, "USD");
  assert.equal(saved.subtotalUsdCents, 2500);
  assert.equal(saved.lines[0].unitPriceUsdCents, 1250);
  assert.equal(saved.lines[0].quantity, 2);
  assert.equal(saved.customer.phone, "+2348012345678");
  assert.equal(saved.customer.shippingAddress.countryName, "Nigeria");
});

test("Flutterwave USD totals below $1 are rejected before pending-order persistence", async () => {
  let writes = 0;
  const repository = {
    getCatalogueRows: async () => [{ ...catalogue[0], price_usd_cents: 40 }],
    createPendingOrder: async () => { writes++; return { orderId: "o", paymentAttemptId: "p", providerReference: "nxf-12345678" }; }
  };
  await assert.rejects(
    prepareCheckout({ body, env, repository, policies }),
    /payment_amount_below_provider_minimum/
  );
  assert.equal(writes, 0);
});

test("checkout fails closed when order-creation release gate is closed", async () => {
  await assert.rejects(
    prepareCheckout({ body, env: { ...env, NEXSORA_ORDER_CREATION_READY: "false" }, repository: {}, policies }),
    /release_gate_closed/
  );
});

test("checkout does not persist when shipping or tax policy is missing", async () => {
  let writes = 0;
  const repository = {
    getCatalogueRows: async () => catalogue,
    createPendingOrder: async () => { writes++; }
  };
  await assert.rejects(
    prepareCheckout({ body, env, repository, policies: { quoteShipping: policies.quoteShipping } }),
    /shipping_or_tax_policy_not_configured/
  );
  assert.equal(writes, 0);
});

test("checkout rejects browser prices and unavailable providers", async () => {
  const repository = {
    getCatalogueRows: async () => catalogue,
    createPendingOrder: async () => ({ orderId: "o", paymentAttemptId: "p", providerReference: "r" })
  };
  const result = await prepareCheckout({ body: { ...body, items: [{ ...body.items[0], price: 0.01 }] }, env, repository, policies });
  assert.equal(result.amountMinor, 2500);
  await assert.rejects(
    prepareCheckout({ body: { ...body, provider: "paystack", currency: "USD" }, env, repository, policies }),
    /selected_payment_method_unavailable/
  );
});

test("NGN checkout requires an approved FX quote and snapshots it", async () => {
  const repository = {
    getCatalogueRows: async () => catalogue,
    createPendingOrder: async order => {
      assert.equal(order.fxSnapshot.source, "approved-test-source");
      assert.equal(order.paymentCurrency, "NGN");
      return { orderId: "o", paymentAttemptId: "p", providerReference: "nxf-12345678" };
    }
  };
  const result = await prepareCheckout({
    body: { ...body, currency: "NGN" }, env, repository,
    policies: {
      ...policies,
      quoteFx: async () => ({
        baseCurrency: "USD", quoteCurrency: "NGN", rate: "1500.25",
        source: "approved-test-source", quotedAt: "2026-12-10T12:00:00.000Z",
        roundingRule: "half-up", policyVersion: "fx-v1"
      })
    }
  });
  assert.equal(result.amountMinor, 3750625);
});

test("FX conversion uses decimal arithmetic and half-up rounding", () => {
  assert.equal(convertMinorWithRate(100, "1.005"), 101);
  assert.equal(convertMinorWithRate(100, "1.004"), 100);
  assert.throws(() => convertMinorWithRate(100, "0"), /positive decimal/);
});

test("idempotency replay returns the existing attempt without writing another order", async () => {
  let writes = 0;
  const existing = { orderId: "existing-order", status: "pending" };
  const repository = {
    findByIdempotencyKey: async key => {
      assert.equal(key, body.idempotencyKey);
      return existing;
    },
    getCatalogueRows: async () => catalogue,
    createPendingOrder: async () => { writes++; }
  };
  const result = await prepareCheckout({ body, env, repository, policies });
  assert.equal(result.replay, true);
  assert.equal(result.existing, existing);
  assert.equal(writes, 0);
});


test("checkout maps PayPal and standard Flutterwave selections to distinct USD payment options", async () => {
  const repository = {
    getCatalogueRows: async () => catalogue,
    createPendingOrder: async () => ({
      orderId: "o", paymentAttemptId: "p", providerReference: "nxf-12345678"
    })
  };
  for (const [paymentMethod, expected] of [
    ["paypal", "paypal,card,googlepay"],
    ["flutterwave", "card, googlepay"]
  ]) {
    const result = await prepareCheckout({
      body: { ...body, provider: "flutterwave", currency: "USD", paymentMethod },
      env: paymentMethod === "paypal" ? { ...env, FLUTTERWAVE_PAYPAL_ENABLED: "true" } : env,
      repository, policies
    });
    assert.equal(result.paymentMethod, paymentMethod);
    assert.equal(result.paymentOptions, expected);
  }
});

test("PayPal remains unavailable until the Flutterwave merchant capability flag is enabled", async () => {
  const repository = {
    getCatalogueRows: async () => catalogue,
    createPendingOrder: async () => { throw new Error("order must not be persisted"); }
  };
  await assert.rejects(
    prepareCheckout({
      body: { ...body, provider: "flutterwave", currency: "USD", paymentMethod: "paypal" },
      env, repository, policies
    }),
    /selected_payment_method_unavailable/
  );
});

test("PayPal cannot be selected with Paystack or a non-USD currency", async () => {
  const repository = {
    getCatalogueRows: async () => catalogue,
    createPendingOrder: async () => {
      throw new Error("order must not be persisted");
    }
  };
  await assert.rejects(
    prepareCheckout({
      body: { ...body, provider: "paystack", currency: "NGN", paymentMethod: "paypal" },
      env, repository, policies
    }),
    /selected_payment_method_unavailable/
  );
  await assert.rejects(
    prepareCheckout({
      body: { ...body, provider: "flutterwave", currency: "NGN", paymentMethod: "paypal" },
      env, repository, policies
    }),
    /selected_payment_method_unavailable/
  );
});
