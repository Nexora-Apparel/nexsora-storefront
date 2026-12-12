# NEXSORA Storefront

International storefront for NEXSORA. The application is maintained as a single monolithic Vercel application with one API dispatcher and the existing Store Manager.

## Current engineering status — 2026-12-12

- Engineering branch: `engineering/preview-sandbox-checkout`
- Latest engineering commit at this record: `ae23433b2356856097116bed80e1019249aa1db1`
- Latest engineering-branch Preview alias: https://nexsora-storefront-git-engineering-previe-605e50-nexora-apparel.vercel.app/
- Existing Store Manager: https://nexsora-storefront-git-engineering-previe-605e50-nexora-apparel.vercel.app/admin/
- Vercel deployment: latest READY deployment on the engineering branch (branch alias above)
- GitHub Actions source validation run #651: passed.
- These URLs are Preview-only. They are not the Production domain.

## Customer routes

- `/` — storefront homepage.
- `/shop/` — product catalogue.
- `/product/?slug=<product-slug>` — product details.
- `/cart/` — shopping cart and checkout flow.
- `/track-order/` — customer order tracking.
- `/faq/` — frequently asked questions.
- `/policies/` — store policies.
- `/admin/` — existing authenticated Store Manager.

## API architecture

`api/index.js` is the authoritative dispatcher. Feature handlers live under `lib/handlers/`; shared payment, order, policy and repository logic lives under `lib/`. Do not create a separate admin application or split the storefront into microservices.

Important routes include:
- `POST /api/checkout` — server-authoritative checkout and payment initialization.
- `GET /api/checkout-status` — public checkout readiness.
- `POST /api/webhooks/paystack` — Paystack webhook.
- `POST /api/webhooks/flutterwave` — Flutterwave webhook.
- `GET /api/order-tracking` — customer order lookup.
- `/api/admin/*` — authenticated Store Manager operations.
- `/api/email-retries` — protected transactional-email retry worker.

## Payment and fulfilment

- Paystack is the NGN provider intended for Nigerian customers.
- Flutterwave is the USD provider intended for international customers.
- Provider selection, amounts and currency are validated server-side. Browser-supplied prices are not trusted.
- Sandbox payment and duplicate-webhook reconciliation have been exercised in Preview.
- Sandbox verification does not certify Live Mode, Production settlement, refunds or chargebacks.
- Manual fulfilment remains supported; the Store Manager records shipment/tracking details.
- Worldwide delivery is presented as free. Checkout tax and FX markup remain disabled by policy.

## Database and release safety

- Database changes are versioned under `database/migrations/`.
- The engineering Preview uses a branch-scoped isolated database override. Never infer a Production database branch from Preview metadata.
- Do not run Production migrations, import store data, provision the Production owner account, or alter Production connection settings without explicit release approval.
- Checkout, order creation, payment-provider activation and transactional email must remain fail-closed in Production until their respective release gates pass.
- Never commit or print database URLs, API keys, webhook secrets, session secrets or other credentials.

## Verification

Run the repository validation suite with:

```bash
npm test
```

The GitHub Actions workflow also checks server and browser JavaScript syntax, relative CommonJS imports and the complete Node test suite.

## Production domain status

`shopnexsora.store` is verified and attached to the Vercel project, but it still aliases to the legacy Coming Soon Production deployment. Do not point it at a Preview deployment. Production cutover requires branch reconciliation, exact Production database mapping, schema/data preparation, owner provisioning, and final release approval.

## Release discipline

- Preserve the existing storefront design and Store Manager.
- Keep the monolithic architecture.
- Keep Production flags disabled until release gates are complete.
- Do not merge draft PRs or rewrite diverged branch history as a shortcut.
- Update this README's Preview links whenever a newer verified engineering Preview becomes the active handoff.
