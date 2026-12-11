# Flutterwave v4 migration plan

Updated: 2026-12-11
Status: design and compatibility audit; no provider switch performed.

## Decision

Do not switch the Flutterwave dashboard/API credentials to v4 until the NEXSORA v4 adapter is implemented and Preview credentials are configured. The current integration is v3 end-to-end:
- Checkout creates hosted payments through `POST https://api.flutterwave.com/v3/payments`.
- Verification calls `GET /v3/transactions/{id}/verify`.
- Webhooks authenticate `verif-hash`, parse `event`, `data.tx_ref`, numeric `data.id`, and `data.status=successful`.

Flutterwave v4 is a broader migration. It uses OAuth 2.0 client credentials, separate sandbox/production API hosts, customer and payment-method resources, charge resources, charge IDs such as `chg_...`, and a changed webhook schema.

## Required implementation

1. Add a v4-only adapter selected explicitly by environment configuration; retain the v3 adapter until v4 passes Preview acceptance.
2. Add OAuth token acquisition with bounded in-memory caching and refresh-before-expiry. Never log tokens or credentials.
3. Add v4 sandbox configuration using `https://developersandbox-api.flutterwave.com`; production host/credentials must remain separate and untouched.
4. Implement the v4 customer/payment-method/charge workflow required by the hosted checkout experience. Do not assume the v3 `/payments` hosted-link call maps directly to v4.
5. Implement v4 charge retrieval and strict verification of charge ID, reference, status, amount, currency and customer/order association.
6. Implement v4 webhook HMAC-SHA256 verification over the exact raw request bytes using `FLW_WEBHOOK_SECRET_HASH`; compare the Base64 digest to `flutterwave-signature` using a constant-time comparison.
7. Parse v4 webhook envelope fields `type`, top-level webhook `id`, `timestamp`, and `data.id`, `data.reference`, `data.status`; retain v3 `verif-hash` parsing only for an explicitly configured v3 mode.
8. Ensure idempotency and payment reconciliation accept v4 charge IDs without weakening the existing order/reference/amount/currency checks.
9. Add unit tests for OAuth expiry, v4 request shapes, v4 charge verification, valid/invalid webhook signatures, raw-body sensitivity, duplicate deliveries, malformed events, and v3 regression coverage.
10. Run all existing Node tests and CI; deploy to Preview only; conduct a complete sandbox checkout and webhook reconciliation test before any provider activation.

## Dashboard / credential gate

Owner action is required only after the v4 implementation is ready:
- Switch the Flutterwave **Test Mode** credentials/API version to v4, not Production.
- Obtain v4 sandbox client ID and client secret from the Flutterwave developer account.
- Configure them as Preview-only Vercel environment variables (names to be finalized with implementation).
- Keep the existing v3 Preview credentials until the v4 Preview path is proven; do not overwrite Production credentials.
- Confirm the Test Mode webhook URL and secret hash. The v4 webhook signature is HMAC-SHA256 Base64 in `flutterwave-signature`; the v3 `verif-hash` protocol is different.
- Never paste credentials or webhook hashes into chat.

## Current release safety

- Preview payment switches remain false.
- Production payment switches and credentials remain untouched.
- No live payment, order, email or Production deployment is authorized by this migration plan.
- Do not switch the dashboard while the v4 charge flow and verification are incomplete.

## Official references

- https://developer.flutterwave.com/v4/docs/authentication
- https://developer.flutterwave.com/v4/docs/environments
- https://developer.flutterwave.com/v4/docs/webhooks
- https://developer.flutterwave.com/v4/api/charges/charges_post
- https://developer.flutterwave.com/v4/api/charges/charges_get
