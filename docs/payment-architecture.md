# NEXSORA Dual Payment Architecture

Status: implementation complete through provider adapters and reconciliation foundation; checkout remains disabled pending Preview sandbox E2E.
Branch: feat/flutterwave-checkout-foundation
Base: development/storefront-build @ 370133fb5ab227445fe8f198c53827b5c1556c00

## Implementation ledger

- Canonical additive migration: `database/migrations/0011_dual_payment_providers.sql` (applied to Neon Preview as recorded in the database ledger).
- The migration has been applied and verified on Neon Preview branch `br-wandering-heart-aw72hnsu` in project `purple-band-73189338`, database `neondb`.
- Preview verification: `orders=0`, `payment_attempts=0`; existing USD order columns and constraints remain intact.
- Production branch `br-sparkling-scene-aw9rrrrt` was not changed.
- Checkout remains disabled; no provider credentials were configured and no real payments were initiated.

## Decision

Implement Paystack and Flutterwave behind one provider-neutral checkout interface. Keep both choices visible to customers, with a location-based recommendation only. Never silently switch providers or create duplicate charges.

- Paystack: NGN checkout only in the NEXSORA product configuration; eligible local and international-issued cards remain subject to merchant activation.
- Flutterwave: NGN and USD checkout where enabled for the merchant account; USD is the default currency when the customer selects Flutterwave, with NGN available as an explicit alternative.
- Currency is selected independently of provider. Do not assume Paystack is NGN-only or Flutterwave is USD-only.
- Current catalogue is USD-denominated. NGN checkout still requires a server-controlled currency conversion rate and persisted rounding snapshot; NEXSORA adds no FX fee or markup. USD checkout does not require conversion.
- International customers may be offered USD only where the selected provider/account has USD charging enabled. Transaction currency and settlement currency are separate.

### Currency and settlement constraints (Nigeria)

- NEXSORA intentionally configures Paystack as NGN-only. International-issued cards may be accepted for an NGN-denominated transaction if Paystack enables them for the merchant account; the card issuer performs any currency conversion. Do not offer Paystack USD checkout.
- Flutterwave's Nigeria pricing/support material says international cards are charged and settled in the merchant's local currency by default. Its dashboard/API may expose additional currency and payout configurations, but the NEXSORA account's exact USD charge and NGN settlement behavior must be confirmed before USD checkout is enabled.
- A foreign-issued card paying an NGN-denominated transaction is not the same as a USD-denominated transaction. The card issuer may convert the NGN amount to the cardholder's currency.
- Do not promise a fixed USD checkout amount to an international customer until the selected provider confirms it can charge USD while paying the Nigerian merchant in NGN without a domiciliary account.

Official account/currency references:
- https://support.paystack.com/en/articles/2130690
- https://support.paystack.com/en/articles/2125314
- https://flutterwave.com/ng/pricing
- https://flutterwave.com/us/support/payments/settlement-in-different-currencies/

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

The additive Preview migration retains the USD catalogue/order snapshot fields and adds:
- payment currency and integer minor-unit totals;
- FX rate, source, timestamp, and rounding rule when conversion is used;
- a `payment_attempts` table with provider, unique reference, transaction ID, amount, currency, status, idempotency key, checkout URL, verification time, and sanitized metadata.

Do not remove legacy USD fields until admin order views, exports, and existing records have a compatible migration path. Use additive migrations first.

## Checkout UI

- Preserve the current NEXSORA design.
- The cart's “Choose payment method” control may open a read-only selection preview while checkout is being built; the final payment action stays disabled until the backend and release gates pass.
- Show a clean provider chooser with Paystack and Flutterwave when each provider is enabled by the server. If none are enabled, explain that checkout is still being prepared.
- Recommendation: Paystack for Nigeria; Flutterwave internationally. This is a default recommendation, not a restriction.
- Selecting Paystack sets currency to NGN and offers no currency switch. The current cart UI labels the Nigeria recommendation based on the delivery-country selector.
- Selecting Flutterwave selects USD by default when enabled. Show NGN as an alternative only when the merchant account has Flutterwave NGN enabled. If USD is unavailable, use the server-provided default currency.
- The default must be chosen from the server-returned enabled currency list. Never show USD as selectable merely because it is the preferred default; if USD is not enabled, show the available NGN option and mark USD unavailable.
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

1. Preserve the existing admin/store-manager authentication. The owner has confirmed that the current store manager login already works; no first-owner bootstrap or replacement admin account is required.
2. Configure real Paystack and Flutterwave **sandbox** credentials in Vercel Preview environment variables. No Production keys are to be copied into Preview.
3. Configure the HTTPS checkout callback URL and provider webhook URLs/secrets in each provider's sandbox dashboard.
4. Verify the Nigerian Flutterwave merchant account's USD charge and settlement behavior. Do not promise USD settlement or enable USD checkout until the account dashboard/provider confirms the capability.
5. Run provider sandbox end-to-end tests for initialization, redirect return, signed webhooks, exact amount/currency/reference verification, duplicate events, failed payments, and idempotent retries.
6. Confirm that the current Preview database and environment are isolated from Production before any release-gate changes.

Owner-approved customer pricing policy: worldwide free delivery and zero checkout tax. Supplier evidence, country allowlists, supplier verification timestamps, and tax-rule configuration are not checkout blockers. The merchant remains responsible for its legal/tax obligations outside checkout.

NGN checkout uses a daily USD/NGN quote from ExchangeRate-API Open Access. The quote is used for currency conversion only; NEXSORA adds no FX fee or markup. The customer-facing attribution link is present in the checkout dialog. This daily rate is not a guarantee of a bank's settlement rate.

## Immediate next implementation stages

1. Leave the existing `/admin` and store-manager authentication flow unchanged; verify payment/order-management integration against the existing manager only where needed.
2. Add provider sandbox keys and webhook secrets to Preview only, using Vercel's encrypted/sensitive environment variable controls.
3. Configure callback/webhook URLs in Paystack and Flutterwave sandbox dashboards.
4. Run isolated end-to-end sandbox payments and verify callbacks/webhooks against persisted attempts.
5. Keep both checkout release gates closed until all sandbox checks pass; do not enable Production checkout without separate explicit release approval.

## Current implementation ledger — 10 Dec 2026

- Cart payment chooser, country-based recommendation refresh, provider availability rendering, and currency defaults are implemented on `feat/flutterwave-checkout-foundation`.
- Paystack is fixed to NGN in the UI; Flutterwave selects USD by default when present in the server-returned currency list; NGN is shown only when enabled.
- The cart chooser is informational only. The final payment action remains disabled and no provider initialization or payment is possible.
- The delivery-country dropdown in this first UI pass is a chooser-local value used for recommendation only; it is not yet connected to a persisted shipping-address form. The eventual order request must use the validated delivery address as the source of truth.
- The provider configuration unit tests currently cover six server-side availability/recommendation cases. Frontend interaction tests and full browser checkout tests remain outstanding.


## Provider adapter implementation — 10 Dec 2026

- `lib/payments/provider-adapters.js` implements server-only Paystack NGN and Flutterwave USD/NGN hosted checkout initialization, provider-side transaction verification, and webhook signature validation helpers.
- The adapter rechecks `NEXSORA_CHECKOUT_READY`, provider secret presence, and the selected provider/currency environment flag at initialization time. Provider references use Paystack-compatible alphanumeric/dot/equal/hyphen characters.
- Paystack initialization uses kobo minor units; Flutterwave initialization converts the integer minor-unit amount into a two-decimal currency amount. Both use HTTPS hosted checkout URLs and the branded NEXSORA title for Flutterwave.
- Paystack verification compares successful status, reference, exact amount, and currency. Flutterwave verification compares successful status, tx_ref, transaction ID, exact currency, and minor-unit amount.
- Webhook helpers validate raw-body Paystack HMAC signatures (timestamped signing-secret format and legacy signature format) and Flutterwave `verif-hash` secret hashes. Handlers must still re-query the provider before changing order state.
- Automated tests cover initialization, currency/release gates, verification mismatches, and webhook signatures. GitHub Actions run `48556277843` passed all source validation and unit-test steps.
- These adapters are not yet exposed through a customer order endpoint. No order creation, checkout redirect, webhook route, or paid-order transition is active.
- The payment schema migration now resides in the canonical `database/migrations/` directory as `0011_dual_payment_providers.sql`; the earlier duplicate under `db/migrations/` was removed to avoid competing migration locations.


## Authoritative cart pricing core — 10 Dec 2026

- `lib/payments/order-pricing.js` validates a cart as product/variant identifiers and quantities only, rejects duplicate lines, malformed UUIDs, unavailable products/options, invalid prices, and integer overflow.
- It recalculates line prices and USD subtotal from published server catalogue rows and snapshots product/variant names, SKUs, prices, quantities, and line totals. Browser-supplied prices are ignored.
- Tests cover base product and variant pricing, publication/stock state, invalid/missing options, duplicate lines, quantity bounds, and overflow.
- GitHub Actions run `48556774909` passed all source checks and all 29 tests (29 passed, 0 failed).
- The helper is not yet called by a customer order endpoint. Shipping, taxes, validated address collection, and NGN FX conversion remain intentionally unconfigured; no total or payment attempt is created until those values can be calculated authoritatively.


## Customer and delivery-address validation — 10 Dec 2026

- `lib/payments/customer-input.js` validates customer email, name, phone, and structured shipping address fields; it normalizes email/country code and rejects malformed country codes, control characters, and overlong values.
- Automated validation covers normalization, missing required fields, invalid email/phone/country, control characters, and field-length boundaries.
- GitHub Actions run `48557134483` passed all source checks and all 33 tests (33 passed, 0 failed).
- This parser does not calculate shipping or tax. A customer-provided country is not sufficient to calculate a payable total; shipping eligibility/rates and tax treatment still need configured, server-authoritative rules before order creation.



## Checkout orchestration and persistence foundation — 10 Dec 2026

- Added `lib/payments/checkout-service.js` as a fail-closed orchestration layer. It validates customer/address input, checks server-side provider/currency availability, loads catalogue rows through a repository, recalculates prices, and requires server-authoritative shipping and tax quotes before persisting anything.
- NGN checkout requires a server-supplied USD/NGN FX quote with source, timestamp, policy version, and explicit half-up rounding. Conversion uses decimal-string/BigInt arithmetic; zero, malformed, stale-format, or missing quotes are rejected. No exchange rate is hardcoded.
- Added `lib/payments/checkout-repository.js`. It reads catalogue prices from PostgreSQL and persists the pending order, line-item snapshots, and payment attempt in one data-modifying SQL statement. The unique payment-attempt idempotency key prevents duplicate order/payment-attempt creation; an existing attempt is returned on a retry.
- Added focused service/repository tests. The initial CI runs exposed a zero-FX-rate validation edge case; it was corrected and the latest validation run is recorded in the project ledger.
- This is an orchestration and persistence foundation, not yet a customer-facing API route. No payment provider initialization is called, no checkout URL is issued, and no order is marked paid. Shipping eligibility, tax treatment, and FX policy implementations remain unconfigured; the service deliberately fails closed until supplied.
- Flutterwave API credentials are not required for this layer. A Flutterwave sandbox secret key and webhook secret hash will be needed when the next stage connects hosted checkout initialization and webhook verification. Add them to Vercel Preview environment variables; do not paste secrets into chat or commit them.
- Production code, Production database, live credentials, and checkout activation remain untouched.


## Monolithic checkout policy enforcement — 10 Dec 2026

- Added `lib/payments/checkout-policies.js` as the server-side policy adapter used by checkout. Per owner instruction, delivery is free worldwide (zero customer shipping charge) and does not depend on a country allowlist, supplier evidence, or `shipping_verified_at`.
- Checkout tax is zero for all destinations under the current store policy. No `NEXSORA_TAX_RULES_JSON` configuration is required. This is a checkout-pricing decision, not a claim that the merchant has no tax obligations outside checkout.
- NGN conversion requires an HTTPS FX endpoint configured by `NEXSORA_FX_API_URL`, a source identifier, a policy version, a positive decimal rate, exact USD/NGN pair, and a fresh timestamp. Optional bearer credentials are read only from `NEXSORA_FX_API_KEY`. Default quote freshness is 15 minutes; configurable range is 30 seconds to 24 hours. No exchange rate is hardcoded.
- Added `POST /api/checkout` to the existing `api/index.js` monolithic dispatcher. It uses the existing checkout service, Neon repository, policy adapter and provider adapters; it does not create a separate function or service.
- The endpoint requires same-origin HTTPS writes, `NEXSORA_ORDER_CREATION_READY=true`, provider readiness, and a configured HTTPS `NEXSORA_CHECKOUT_CALLBACK_URL`. It persists pending orders atomically, initializes hosted payment, then stores the checkout URL. Idempotent retries return the existing hosted URL or retry initialization against the existing payment reference.
- Added repository support for updating a pending payment attempt with its hosted checkout URL.
- Updated `tests/checkout-policies.test.js` to assert worldwide zero-cost delivery without supplier evidence and zero checkout tax without country tax-rule configuration.
- Neon Preview inspection confirms the existing published Shipping policy is conditional on supplier/carrier destination eligibility; product rows expose `shipping_verified_at`. The store has no structured tax rules yet. Preview Production branch was not queried or modified.
- **Configuration still required before enabling order creation:** a trusted USD/NGN conversion source only if NGN checkout is enabled; HTTPS callback URL; sandbox provider credentials and webhook secret hash. No shipping allowlist, supplier-evidence fields, tax schedule, or tax-rule environment variable is required by the current free-delivery/zero-checkout-tax policy. NGN conversion is a currency calculation, not an FX fee; no markup is added.
- Checkout remains disabled unless both order-creation and provider release gates are explicitly enabled. No production database or production deployment was modified.


## Owner policy correction — worldwide free delivery and zero checkout tax — 10 Dec 2026

- Owner confirmed NEXSORA will use suppliers capable of delivering to all countries and instructed that supplier evidence must be removed from checkout.
- Checkout policy returns eligible worldwide delivery with a USD zero amount; no supplier verification timestamp, shipping verification timestamp, country allowlist, or supplier-evidence record is required by the payment path.
- Checkout tax is zero for every destination and no tax-rule configuration is required.
- No delivery charge, checkout tax, FX fee, or FX markup is added to the customer total.
- NGN checkout still requires a conversion calculation because the catalogue is USD-denominated and Paystack is configured for NGN. This is not an FX fee or markup; no rate is hardcoded. If no currency conversion at all is desired, the catalogue/payment currency design must be changed before enabling NGN checkout.
- Removed shipping_verified_at from the checkout catalogue query and authoritative order-pricing lines. Existing database columns are left untouched for compatibility; they no longer gate checkout.
- Checkout release gates remain closed pending provider sandbox credentials, callback configuration, and end-to-end verification. Production remains untouched.


## NGN conversion source — 10 Dec 2026

- Implemented USD-to-NGN rate retrieval from ExchangeRate-API Open Access (`https://open.er-api.com/v6/latest/USD`). It is keyless and publishes daily rates; the implementation rejects failed responses, unsupported pairs, future timestamps, and rates older than 36 hours.
- The rate is used only to calculate the NGN payment amount; NEXSORA adds no FX fee or markup. Amount rounding remains half-up and the order stores the rate/source/timestamp/policy version for reconciliation.
- Required attribution: **Rates By Exchange Rate API** linking to `https://www.exchangerate-api.com/docs/free`. The provider permits cached commercial conversion use but prohibits redistribution of raw rate data. Do not expose raw rate tables to customers.
- Source documentation: https://www.exchangerate-api.com/docs/free. Daily rates are not real-time market quotes; this policy is not a guarantee of bank settlement rates.


## Provider request and amount-verification hardening — 11 Dec 2026

- Payment-provider HTTP requests now have a 15-second abort timeout. Provider errors continue to be normalized and do not expose upstream response bodies or credentials.
- Flutterwave verification now parses provider major-unit amounts into integer minor units using strict decimal-string arithmetic. Values with more than two fractional digits, negative values, exponent notation, malformed strings, or unsupported precision cannot round into a matching payment.
- The verifier still requires successful provider status, exact transaction ID, persisted transaction reference, currency, and integer minor-unit amount before reconciliation can mark an order paid.
- Unit tests cover timeout-signal propagation, exact amount parsing, and rejection of over-precision provider amounts.
