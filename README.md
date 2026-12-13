# NEXSORA Storefront

International e-commerce storefront targeting customers in the United States and Europe.

## Implemented
- Responsive NEXSORA landing page and collection navigation.
- USD money formatting and integer-cent price utilities.
- Cart normalization, quantity handling, subtotal calculation, and resilient browser persistence.
- Public runtime configuration endpoint.
- Fail-closed checkout readiness endpoint.

## Current configuration
- Store currency target: USD
- Analytics: Google Analytics 4
- Payments: Paystack (USD checkout remains disabled until settlement and compliance checks pass)
- Hosting: Vercel
- Development branch: `development/storefront-build`

## Release gates
- Populate products only with verified names, images, USD prices, and stock status.
- Confirm Paystack USD card acceptance and USD settlement eligibility for the verified bank account.
- Define and validate US/EU shipping, delivery, tax, returns, and privacy requirements.
- Enable checkout only after all of the above are verified and server-side payment initialization and verification are implemented.
- Never commit Paystack secret keys or other credentials.
- Payment initialization and verification must run server-side; client-supplied prices are never trusted.
- Preserve the approved landing-page direction and validate changes in a Preview deployment before Production.

## Architecture
```
api/
  config.js
  checkout-status.js
src/
  data/products.js
  lib/cart.js
  lib/cart-store.js
  lib/money.js
  main.js
  styles/storefront.css
index.html
```


## Storefront routes

- `/` — brand homepage and collection navigation.
- `/shop/` — catalogue rendered from `src/data/products.js`, with category filtering.
- `/product/?slug=<product-slug>` — product detail page backed by the same authoritative catalogue.
- `/cart/` — persistent shopping bag with quantity controls and USD subtotal.

The catalogue intentionally remains empty until products have verified descriptions, supplier-authorized image assets, USD retail prices, and stock status. The cart calculates totals only from the authoritative catalogue; it does not trust browser-submitted prices.

### Payment release gate

The cart currently displays checkout as unavailable. The readiness endpoint is not a payment processor: the server-side Paystack initialize, callback handling, and transaction verification flow must be implemented and tested before checkout can be enabled. The UI remains disabled even if readiness environment flags are accidentally set.


## Current Preview access links

The latest READY Vercel Preview deployment currently verified for this project is:
- Storefront: https://nexsora-storefront-99aw32dpb-nexora-apparel.vercel.app/
- Existing Store Manager: https://nexsora-storefront-99aw32dpb-nexora-apparel.vercel.app/admin/
- Deployment source commit: `0a40829f5eb774dde1e35b6a9d0d323de5549394` (branch `development/storefront-build`).

These are Preview links, not Production links. The deployment is an intermediate build; the complete latest mobile-navigation source has not yet been deployed because Vercel's daily deployment API quota was exceeded. Use this section as the single active source for Preview URLs. Historical deployment URLs are intentionally not repeated here.
