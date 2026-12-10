# NEXSORA Storefront

International e-commerce storefront targeting customers in the United States and Europe.

## Implemented
- Responsive NEXSORA landing page and collection navigation.
- USD money formatting and integer-cent price utilities.
- Cart normalization, quantity handling, subtotal calculation, and resilient browser persistence.
- Public runtime configuration endpoint.
- Fail-closed checkout readiness endpoint.

## Current configuration
- Store catalogue currency: USD (integer cents).
- Planned payment providers: Paystack and Flutterwave.
- Hosting: Vercel.
- Development branch: `development/storefront-build`.
- Payment feature branch: `feat/flutterwave-checkout-foundation`.

## Payment architecture status

The dual-provider design is documented in [docs/payment-architecture.md](docs/payment-architecture.md). Provider adapter foundations and the payment-method selection UI are implemented on the payment feature branch, but the adapters are not yet connected to customer order creation or webhooks. Checkout remains disabled.

- Paystack and Flutterwave will be independent provider adapters behind one server-side checkout service.
- Customers can choose either available provider; location changes the recommendation only.
- Provider and transaction currency are separate decisions. Both providers' international-payment features require merchant eligibility and activation.
- The catalogue is USD-based. NGN checkout requires a server-controlled, approved FX conversion policy. No exchange rate is hardcoded.
- A redirect or browser success message never marks an order paid. Server-side transaction verification and verified webhooks are mandatory.
- Never commit payment credentials or expose secret keys to browser code.

## Release gates
- Confirm Paystack and Flutterwave merchant approval and international-card activation.
- Confirm which charge currencies are enabled for the NEXSORA merchant accounts and how each currency is settled to the Nigerian bank account.
- Approve the USD-to-NGN pricing/FX policy for the USD catalogue.
- Define and validate destination-specific shipping, delivery, tax, returns, and privacy requirements.
- Add provider-neutral payment attempts and multi-currency order snapshots using additive database migrations.
- Implement server-side payment initialization, callbacks, webhook signature verification, transaction verification, and idempotent reconciliation.
- Test both providers end-to-end in Preview before any Production release.
- Keep checkout disabled until every release gate passes.

## Architecture
```
api/
  index.js
  config.js
lib/
  handlers/
  payments/
src/
  data/products.js
  lib/cart.js
  lib/cart-store.js
  lib/money.js
  styles/storefront.css
index.html
```

## Storefront routes
- `/` — brand homepage and collection navigation.
- `/shop/` — catalogue rendered from `src/data/products.js`, with category filtering.
- `/product/?slug=<product-slug>` — product detail page backed by the same authoritative catalogue.
- `/cart/` — persistent shopping bag with quantity controls and USD subtotal.

The catalogue intentionally remains empty until products have verified descriptions, supplier-authorized image assets, USD retail prices, and stock status. The cart calculates totals only from the authoritative catalogue; it does not trust browser-submitted prices.

## Payment release gate

The cart currently displays checkout as unavailable. The readiness endpoint is not a payment processor: server-side order creation, provider initialization, callback handling, webhook verification, and transaction reconciliation must be implemented and tested before checkout can be enabled. The UI remains disabled even if legacy readiness environment flags are accidentally set.
