# NEXSORA Dual Payment Architecture

Status: design baseline — checkout remains disabled.
Branch: feat/flutterwave-checkout-foundation
Base: development/storefront-build @ 370133fb5ab227445fe8f198c53827b5c1556c00

## Decision

Implement Paystack and Flutterwave behind one provider-neutral checkout interface. Keep both choices visible to customers, with a location-based recommendation only. Never silently switch providers or create duplicate charges.

- Paystack: local and eligible international card payments, subject to merchant activation.
- Flutterwave: local and eligible international card payments, subject to merchant activation.
- Currency is selected independently of provider. Do not assume Paystack is NGN-only or Flutterwave is USD-only.
- Current catalogue is USD-denominated. NGN checkout requires a server-controlled FX policy and a persisted rate/rounding snapshot. Do not invent or hardcode an FX rate.
- International customers may be offered USD only where the selected provider/account has USD charging enabled. Transaction currency and settlement currency are separate.

## Customer flow

1. Cart sends product IDs, variant IDs, quantities, customer email, and shipping destination; never sends trusted prices.
2. Server reloads catalogue prices and validates availability, quantity, variant, destination, shipping, and tax.
3. Server calculates the payable total in a supported currency using an approved FX policy when conversion is required.
4. Customer chooses Paystack or Flutterwave. The location recommendation is guidance only.
5. Server creates a pending order/payment attempt with immutable amount, currency, provider, reference, and pricing snapshot.
6. Server initializes the selected provider and returns only its hosted checkout URL.
7. Customer completes payment on the provider-hosted page.
8. Callback is informational only. Server verifies the transaction with the provider API; signed webhooks are independently verified and reconciled idempotently.
9. Order becomes paid only after provider, reference, amount, currency, and successful status all match the stored payment attempt.

## Provider integration contracts

### Flutterwave

Use the current hosted Checkout API (server-side POST to the documented payments endpoint). Keep the secret key server-only. Persist a unique tx_ref. Verify the transaction server-side and check successful status, tx_ref, exact expected amount, and currency. Validate webhook signatures and re-query the transaction before fulfilment.

Official references:
- https://developer.flutterwave.com/docs/collections-inflow/flutterwave-standard
- https://developer.flutterwave.com/docs/transaction-verification
- https://developer.flutterwave.com/docs/webhooks

### Paystack

Use server-side transaction initialization and hosted authorization URL. Keep the secret key server-only. Verify the transaction server-side and check status, reference, amount, and currency. Validate webhook signatures and reconcile idempotently.

Official references:
- https://paystack.com/docs/v2/payments/online/quickstart
- https://paystack.com/docs/payments/verify-payments/
- https://paystack.com/docs/payments/webhooks/

## Data model requirements

The existing orders schema is USD-only. Before enabling either provider, introduce provider-neutral fields and immutable payment snapshots:
- order currency and integer minor-unit totals;
- provider and provider transaction reference;
- payment attempt status and idempotency key;
- base catalogue subtotal in USD cents;
- FX rate, source, timestamp, rounding rule, and converted minor-unit total when conversion is used;
- shipping and tax calculation snapshots;
- provider verification timestamp and sanitized verification metadata.

Do not remove legacy USD fields until admin order views, exports, and existing records have a compatible migration path. Use additive migrations first.

## Checkout UI

- Preserve the current NEXSORA design.
- Replace the disabled checkout button only after the backend and release gates pass.
- Show a clean provider chooser with Paystack and Flutterwave.
- Recommendation: Paystack for Nigeria; Flutterwave internationally. This is a default recommendation, not a restriction.
- Display the final amount and currency before redirecting.
- Clearly report unavailable providers rather than presenting a dead choice.
- No customer-facing claim of guaranteed USD acceptance until the merchant dashboard confirms activation.

## Security and reliability

- Never accept prices, discounts, shipping fees, taxes, or totals from the browser as authoritative.
- Never expose secret keys in frontend code, logs, or committed files.
- Use cryptographically strong unique references.
- Use database transactions/constraints for idempotent order and payment state transitions.
- Treat redirects as untrusted; only server verification can mark an order paid.
- Verify webhook signatures, then independently verify payment with provider APIs.
- Enforce exact provider, amount, currency, and reference matching.
- Handle retries, duplicate webhooks, abandoned checkouts, underpayments, overpayments, refunds, and chargebacks.
- Keep live checkout disabled until account eligibility and end-to-end sandbox tests pass.

## Release blockers

1. Merchant approval and international-card activation for both providers.
2. Written/dashboard confirmation of USD transaction currency for the Nigerian merchant profile and the resulting NGN payout/FX behavior.
3. Approved USD-to-NGN pricing policy for the USD-based catalogue.
4. Shipping/tax calculation policy for each supported destination.
5. Additive database migration and provider verification/webhook tests.
6. Test transactions and order reconciliation in Preview.

## Immediate next implementation stages

1. Additive schema migration for provider-neutral payment attempts and multi-currency order snapshots.
2. Shared checkout service and provider adapters.
3. Server-side order creation and provider initialization endpoints.
4. Callback and webhook verification/reconciliation endpoints.
5. Checkout chooser UI and customer-facing status handling.
6. Sandbox integration tests; keep production disabled.
