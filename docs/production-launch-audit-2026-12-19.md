# NEXSORA Production Launch Audit — 2026-12-19 (reconciled)

Repository: `Nexora-Apparel/nexsora-storefront`  
Production storefront project: `nexsora-storefront` (`prj_8eGjTuUfOBQ91s7Czl5IaSOlTGq8`)  
Production Store Manager project: `nexsora-store-manager` (`prj_yWFHtWc99l2ziOtbxzDZVV5TY6tL`)  
Neon project: `purple-band-73189338`  
Production Neon branch: `br-sparkling-scene-aw9rrrrt` (`main`)

## Executive status

**NO-GO for customer orders and public launch.** The Store Manager production runtime is healthy and connected to Production main, but the custom domain still serves an older coming-soon shell. No product is published, all 10 product image records lack rights verification, supplier/shipping economics need correction for the steamer, merchant-level payment activation and settlement eligibility remain unverified, and the latest Vercel builds are blocked by the free-account build-rate limit.

No customer orders, payment attempts, supplier orders, or supplier payments were created.

## 1. Deployment and domain

- `shopnexsora.store` and `www.shopnexsora.store` are verified on the correct `nexsora-storefront` Vercel project. The www hostname redirects to the apex.
- The apex currently returns HTTP 200 but serves the older "Coming soon" landing page. `/api/products` and `/shipping` return 404 on the custom domain. This is an application deployment mismatch, not a domain verification failure.
- The READY main-branch Production candidate `dpl_ECqLQ1577CQr1ASy7pRjQ1xJnDp3` (`https://nexsora-storefront-5pidywdc7-nexora-apparel.vercel.app`) passes HTTP 200 checks for `/`, `/shop/`, `/cart/`, `/faq/`, `/policies/`, `/product/`, `/api/products`, `/api/policies`, `/api/config`, and `/api/checkout-status`. Its product API correctly returns an empty catalogue and checkout remains disabled.
- That candidate has only its Git-main Vercel alias; it does not currently carry the custom domain. The custom domain remains on the older coming-soon deployment. Do not alias it until product and payment gates pass.
- Store Manager production is READY at `https://nexsora-store-manager.vercel.app/`. Its login page is also available at `https://nexsora-store-manager.vercel.app/admin/`.
- On the live Manager host, `/admin/`, `/admin/admin.js`, and `/admin/admin.css` return 200. Unauthenticated `/api/admin/auth/session` returns 401. `/api/admin/products` and `/api/admin/cj/mappings` correctly return 401.
- Manager setup status reports initialized. The owner must still sign in manually to verify the actual account session, refresh persistence, and logout.
- The Manager production `DATABASE_URL` now points to the same Production Neon main branch used by the storefront. The active admin password hash was synchronized from the populated Preview branch only after email, role, and active-state identity matched. No plaintext password was accessed.
- Do not change domain DNS or project assignment until a new storefront production deployment passes all smoke tests.

## 2. Shared routing correction

- The repository uses one shared `vercel.json` for both Vercel projects.
- The previous root rewrite sent `/` to `/admin/index.html`, which would have made the manager login replace the customer homepage on both projects.
- The previous global `X-Robots-Tag: noindex, nofollow` header would also have prevented search indexing of the public storefront.
- Both unsafe shared rules have been removed on the feature branch. The public storefront stays at `/`; the private manager login is explicitly at `/admin/` on the isolated manager hostname. API dispatch remains under `/api/*`.
- `admin/index.html` retains its own `noindex,nofollow` meta tag. The public storefront no longer inherits a global noindex response header.
- A new Vercel deployment is required to make this routing correction live. The free-account build-rate limit is currently blocking new builds; no paid upgrade or repeated deployment retries were attempted.

## 3. Production database and migrations

- Production main has 24 public tables and 269 public columns.
- The updated read-only migration classifier reports migrations 0005–0026 and the ordered sequence as `applied_and_verified`.
- GitHub Actions run `50538734785` passed the complete Node.js test suite, syntax/import checks, and PostgreSQL 18 rehearsal for migrations 0001–0026.
- Production currently contains 8 product records, 10 image metadata rows, 6 supplier mappings, 5 published policies, 0 orders, 0 payment attempts, and 1 active admin account.
- No test orders, payment attempts, customer records, support records, or Preview transactional data were copied into Production.

## 4. Catalogue and supplier readiness

There are **zero published products**. Six records are drafts; two are archived.

| Product | Price | Supplier verification | Images | Launch status |
|---|---:|---|---:|---|
| Portable Mini Garment Steamer | $15.99 | 1 verified CJ mapping; cost $4.71 | 1 | Hold: US-US shipping quote is $10.29, leaving only $0.99 before payment fees at current price |
| Portable USB Rechargeable Water Dispenser Pump | $29.99 | 2 verified CJ mappings; cost $4.09 | 2 | Hold: CJ-owned stock is zero; factory sourcing only, so dispatch readiness must be confirmed |
| Motion-Sensor Cabinet Light | $24.99 | Mapping pending | 2 | Hold |
| 2-in-1 Glass Oil Dispenser & Sprayer | $27.99 | 2 mappings pending due variant mismatch | 1 | Hold |
| Electric Makeup Brush Cleaner Machine | $34.99 | No verified CJ mapping | 3 | Hold |
| Heatless Satin Hair Curling Rod Set | $14.99 | No verified CJ mapping | 1 | Hold |

- Steamer: CJ connection and variant mapping are verified. The selected green US variant has 917 CJ-owned US units and additional China factory stock. The current US-to-US USPS+ quote is $10.29 with a 3–7 day estimate. At $15.99 with free delivery, goods plus shipping consume $15.00 before payment fees and other operating costs. Do not publish at the current price.
- Water dispenser: two CJ variants are linked and supplier cost is $4.09. CJ-owned stock is zero; reported stock is factory stock. China-to-US options include $8.25 at 7–13 days and $10.19 at 4–7 days. Do not describe factory stock as CJ warehouse stock or dispatch-ready inventory.
- Three mappings remain pending: two oil-dispenser variants and one motion-sensor light mapping. The oil-dispenser colour/variant mismatch must be corrected before use.
- All 10 product image records have zero `rights_verified_at` values. CJ's published User Agreement limits use of platform content to purposes permitted by CJ; its 2025 Dropshipping Agreement describes CJ product images and digital files as for sales purposes only. The connected app tools do not expose whether this account accepted that specific Dropshipping Agreement, so supplier listing visibility alone is not enough to mark image rights verified. See https://www.cjdropshipping.com/user-agreement/en and https://oss.cjdropshipping.com/pdf/CJ%20Dropshipping%20Agreement%202025.6.12.pdf. Confirm the account's accepted agreement or replace the images with assets carrying independently clear commercial-use rights before publication.

## 5. Customer policies

All five Production policy rows are published and the read-only checks pass:

- Free delivery is stated; no separate delivery fee is added at checkout.
- CJ-owned warehouse shipments have a standard 1–7 day estimate where the route supports it.
- Factory-sourced inventory has a separate 1–14 day estimate with international-route/customs/carrier caveats.
- Returns are accepted within 30 days.
- NEXSORA covers reasonable return shipping costs for approved returns; customers must contact NEXSORA before sending an item back.
- Terms state no separate store-added FX markup or checkout tax; provider/bank conversion costs and authority-imposed taxes/duties may still apply where relevant.
- Contact policy contains `hello@shopnexsora.store`.

## 6. Checkout and order handling

- The current Storefront production deployment's configuration endpoint returns a configured live Paystack public key and USD display currency. Checkout status nevertheless returns `enabled:false`, `orderCreationReady:false`, and `checkoutReady:false`.
- Provider configuration is deliberately conservative: Paystack is configured for NGN only; Flutterwave supports USD and NGN in code, but its currency flags are disabled in Production. No provider is currently enabled.
- For a Nigeria-based Paystack merchant, international payments must be enabled in the merchant Dashboard after compliance activation. Paystack's current support documentation states that USD settlement for Nigerian merchants requires a Zenith Bank USD domiciliary account; local-currency settlement remains an option. See https://support.paystack.com/en/articles/2130690.
- The current store design is Paystack NGN for Nigerian customers and Flutterwave USD for international customers. Verify the account's international-card eligibility and settlement destination in the Flutterwave Dashboard before enabling its USD flag. Do not enable checkout until provider acceptance, settlement, server-side initialization, callback verification, idempotency, order creation, and refund handling have been validated.
- Manual fulfilment remains the intended model. Supplier order drafts are review-only; do not automatically place CJ orders or supplier payments.
- Current order and payment-attempt counts are both zero.

## 7. CI and release integration

- Draft release PR: https://github.com/Nexora-Apparel/nexsora-storefront/pull/31
- Branch: `feat/nexsora-manager-host-runtime`; base: `main`.
- Latest run at the time of this audit: `50538492189`. Syntax and Node tests passed; PostgreSQL migration rehearsal was still in progress.
- Vercel deployment checks fail because the account reached its build-rate limit. This is an infrastructure quota block, not evidence of a code build failure.
- Keep PR #31 draft until the latest CI run passes and the project can deploy a preview with the corrected shared routing.

## 8. Required release sequence

1. Confirm CI run `50538492189` completes successfully.
2. Keep PR #31 draft until a Vercel Preview build can verify the shared routing correction.
3. Verify the customer storefront at `/`, `/shop/`, `/cart/`, `/policies/`, and `/api/products`; verify the manager at `/admin/` and its unauthenticated 401 protections.
4. Have the owner sign in to the Manager and confirm session refresh/logout.
5. Replace or verify commercial image rights for all intended launch products.
6. Correct the steamer's price/shipping margin; confirm the water dispenser's factory-sourcing process and destination-specific delivery; resolve pending mappings.
7. Verify Paystack USD acceptance and settlement eligibility, then run server-side payment lifecycle tests while checkout remains disabled.
8. Only after all gates pass, merge the release integration, deploy to Production, and verify the new storefront deployment before allowing it to serve `shopnexsora.store`.
9. Run a final end-to-end customer journey and launch checklist. Do not announce the store as open before that check.



### Final follow-up — 2026-12-19

- Fixed a duplicated phrase in the Production Shipping & Delivery policy: the factory-sourced 1–14 day estimate now appears once and is correctly labelled. Rechecked the live row after the correction.
- Updated migration 0026 to normalize that duplicate safely and pinned its exact Git blob in the PostgreSQL rehearsal script.
- Latest CI run `50538734785` completed successfully for the migration pin and all source checks.
