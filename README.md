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
