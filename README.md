# NEXSORA Storefront

International e-commerce storefront targeting customers in the United States and Europe.

## Current configuration
- Store currency target: USD
- Analytics: Google Analytics 4
- Payments: Paystack
- Hosting: Vercel

## Security and release rules
- Never commit Paystack secret keys or other credentials.
- Payment initialization and verification must run server-side.
- Do not publish invented products, prices, inventory, shipping rates, or tax rules.
- Preserve the approved landing-page design.
- Validate changes in a Preview deployment before Production.

## Planned architecture
```
api/
  config.js
  initialize-payment.js
  verify-payment.js
src/
  data/products.js
  lib/cart.js
  styles/storefront.css
public/
  images/
tests/
```
