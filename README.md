# NEXSORA Storefront

International e-commerce storefront for customers across supported destinations.

## Implemented
- Responsive NEXSORA landing page and collection navigation.
- USD money formatting and integer-cent price utilities.
- Cart normalization, quantity handling, subtotal calculation, and resilient browser persistence.
- Public runtime configuration endpoint.
- Fail-closed checkout readiness endpoint.

## Current configuration
- Store currency target: USD
- Analytics: Google Analytics 4
- Payments: Paystack (NGN) + Flutterwave (USD); all Production checkout, order-creation and payment flags remain disabled.
- Hosting: Vercel
- Production branch: `main`; release changes are prepared through scoped, reviewed pull requests.

## Release gates
- Populate the catalogue only with supplier-verified products, authorised images, USD retail prices, destination eligibility and confirmed stock.
- Verify Paystack NGN and Flutterwave USD credentials, settlement eligibility, webhook verification and sandbox payment-to-order flows.
- Confirm the five published customer policies are seeded and visible, including the 1–14 day estimate, 30-day return request period and customer-paid approved-return shipping subject to mandatory law. Free delivery remains a store-level pricing setting and is not described in policy copy.
- Test owner login, product image editing, customer support inbox, manual fulfilment and tracking.
- Keep Production checkout, order creation, payments and transactional email disabled until all release checks pass and live activation is separately authorised.
- Cut over shopnexsora.store and www only after the approved Production deployment and owner-session checks are complete.
- Never commit Paystack secret keys or other credentials.
- Payment initialization and verification must run server-side; client-supplied prices are never trusted.
- Preserve the approved landing-page direction and validate changes in a Preview deployment before Production.

## Architecture
```
api/index.js              # Monolithic serverless API router
lib/handlers/             # Server-side storefront and Store Manager handlers
lib/payments/             # Payment initialization, verification and reconciliation
admin/                    # Existing owner Store Manager
database/migrations/     # Ordered PostgreSQL schema changes
src/                      # Storefront modules, cart and product UI
index.html                 # Public storefront homepage
```


## Storefront routes

- `/` — brand homepage and collection navigation.
- `/shop/` — catalogue rendered from `src/data/products.js`, with category filtering.
- `/product/?slug=<product-slug>` — product detail page backed by the same authoritative catalogue.
- `/cart/` — persistent shopping bag with quantity controls and USD subtotal.

The catalogue intentionally remains empty until products have verified descriptions, supplier-authorized image assets, USD retail prices, and stock status. The cart calculates totals only from the authoritative catalogue; it does not trust browser-submitted prices.

### Payment release gate

The server-side payment paths include provider initialization, callbacks/webhooks, verification and duplicate-event reconciliation. Production remains fail-closed: checkout, order creation and provider flags are disabled until credentials, settlement, webhook verification and sandbox end-to-end tests are complete. The customer UI must remain unavailable while those readiness flags are off.


## Current deployment links

Current READY build from the Production `main` branch (Vercel Preview target; **not yet promoted to Production**):
- Storefront: https://nexsora-storefront-git-main-nexora-apparel.vercel.app/
- Existing Store Manager: https://nexsora-storefront-git-main-nexora-apparel.vercel.app/admin/
- Source commit: `e54387c3775ba14ef1b2128878d176aa454e5feb`.

**Active Production target:** Vercel still identifies the older Coming Soon deployment as the project's Production deployment. The `main` branch build above is READY but has only its Git-branch Preview alias; it is not serving the Production aliases yet.

**Custom-domain status:** `shopnexsora.store` is verified and attached to this Vercel project. `www.shopnexsora.store` is verified and configured to redirect to the apex with HTTP 308. Both currently route through the older Production target. The remaining cutover is a controlled promotion of the reviewed `main` build to Vercel Production; no DNS change is currently required.

**Checkout status:** Production checkout, order creation, Paystack and Flutterwave activation remain disabled. The store must not accept live customer orders until the release checks and production promotion are complete.

Preview URLs are temporary and must be taken from the latest Vercel deployment record. Do not reuse historical Preview URLs from older commits.
