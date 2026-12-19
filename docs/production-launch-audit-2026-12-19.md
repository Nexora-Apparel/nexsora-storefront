# NEXSORA Production Launch Audit — 2026-12-19

Repository: `Nexora-Apparel/nexsora-storefront`
Production storefront project: `nexsora-storefront`
Production Store Manager project: `nexsora-store-manager`
Neon project: `purple-band-73189338`

## Executive status

**NO-GO for customer orders.** The storefront deployment is healthy, but the custom domain still serves an older deployment, the storefront Production database has no catalogue or policies, the current Preview product assets lack image-rights evidence, and payment activation remains disabled pending provider/settlement verification.

No Production database writes, schema migrations, product transfers, payment setting changes, supplier orders, or domain reassignment were performed during this audit.

## 1. Deployment and domain routing

- Latest inspected storefront Production deployment: `dpl_ECqLQ1577CQr1ASy7pRjQ1xJnDp3`
- Deployment URL: https://nexsora-storefront-5pidywdc7-nexora-apparel.vercel.app/
- Source branch/commit: `main` / `e54387c3775ba14ef1b2128878d176aa454e5feb`
- Deployment state: READY.
- The deployment's `/`, `/shop/`, `/cart/`, `/faq/`, `/policies/`, and `/api/products` routes were verified over HTTP. Static routes returned 200; product API returned `{"ok":true,"products":[]}`.
- `shopnexsora.store` is attached to the correct storefront Vercel project and verified. `www.shopnexsora.store` redirects to the apex.
- The custom domain still serves an older landing-page deployment (old green/lime design, “COMING SOON”, old `hello@nexsora.com` contact) and `/shop/` returns 404 on the custom domain.
- The newer deployment is not yet the deployment serving the custom domain. Reassign the domain only after database and launch gates pass.
- Store Manager production remains READY at https://nexsora-store-manager.vercel.app/ and is a separate Vercel project using the same GitHub repository.

## 2. Neon branch comparison

Production branch: `br-sparkling-scene-aw9rrrrt` (`main`).
Populated Preview branch: `br-odd-violet-awjrhy0d` (`preview/engineering/preview-sandbox-checkout-seeded`).

| Metric | Production main | Populated Preview |
|---|---:|---:|
| Public tables | 17 | 24 |
| Public columns | 184 | 269 |
| Products | 0 | 8 |
| Store policies | 0 | 5 |
| Orders | 0 | 5 |
| Admin users | 1 | 1 |
| Product images | 0 | 10 |
| CJ supplier mappings table | absent | present |

Seven Preview tables are absent from Production:
- `cj_api_request_gate`
- `cj_order_freight_quotes`
- `cj_shipping_quotes`
- `cj_supplier_order_drafts`
- `product_media_cleanup_jobs`
- `product_supplier_mappings`
- `product_videos`

Production has no tables absent from Preview. All 85 additional Preview columns belong to the seven additional tables; no conflicting column definitions were found in shared tables.

**Do not transfer the five Preview orders.** Their test/customer classification has not been established. Catalogue migration must explicitly exclude orders, order items, payment attempts, support records, audit events, and admin sessions.

## 3. Migration state

The repository's read-only migration-state classifier was executed against both identified branches.

- Production main: migrations 0005–0015 are applied and verified. Migration 0016 (CJ mapping foundation) is not started. Later CJ/media migrations are partial/unknown because their prerequisite objects are absent. Migration 0019 policy defaults are not started.
- Populated Preview: migrations 0005–0018 and 0020–0025 are applied and verified. Migration 0019 is partial/unknown because the five existing owner-managed policy bodies do not match the migration's default seed text.
- The Preview policy records are not to be overwritten with the generic migration 0019 defaults.
- The feature branch contains migration files 0001–0025, and CI run `50507815226` passed the PostgreSQL 18 migration rehearsal for 0001–0025 plus the Node test and syntax/import checks.

## 4. Product and media readiness

Preview contains 8 products: 6 published and 2 archived. The six published products have 10 product images across them.

However:
- All 6 published products have null product-level `supplier_verified_at`, `shipping_verified_at`, and `image_rights_verified_at`.
- All 10 product images have alt text, but zero have a non-empty `rights_source` and zero have `rights_verified_at`.
- The steamer's CJ native connection and one internal mapping are verified independently, but this does not establish image rights or fulfilment verification for the product record.
- No product should be made publicly purchasable until the exact supplier identity, destination shipping, stock status, and image-use rights have been verified and recorded.

## 5. Policy reconciliation

The five Preview policy rows are published and contain owner-managed text:
- Free delivery is stated.
- Returns request period is 30 days from delivery.
- Terms state no separate delivery fee, foreign-exchange markup, or store-applied checkout tax.
- Current Shipping & Delivery text says 1–14 days, which conflicts with the owner's requested 1–7 day standard estimate.
- Preserve the current policy text and update only the delivery estimate after the final wording is checked. Do not run migration 0019's generic seed over existing policies.
- Production main currently has zero policy rows. A Production policy seed must use the corrected owner-approved wording, not the generic migration defaults.

## 6. Payment and order handling

- Checkout remains fail-closed. No live payment is accepted.
- Paystack USD acceptance and USD settlement eligibility remain unverified.
- The deployed storefront API is not a payment processor; server-side initialization, callback handling, idempotent verification, and order creation must be tested before checkout activation.
- Manual fulfilment remains the intended model. Supplier-order drafts are review-only; do not place CJ orders or supplier payments automatically.
- Do not migrate Preview orders or payment attempts to Production.

## 7. Integration PR

Draft release integration PR: https://github.com/Nexora-Apparel/nexsora-storefront/pull/31

- Head: `feat/nexsora-manager-host-runtime`
- Base: `main`
- At creation: 304 commits ahead, no divergent commits behind, 79 changed files.
- PR is draft and must not be merged until the database, policy, product-rights, payment, and domain gates above are resolved.
- Latest relevant successful CI: run `50507815226`.

## 8. Next release sequence

1. Complete review of PR #31 and its checks; do not merge prematurely.
2. Prepare a Production migration plan from migrations 0016–0025. Keep policy migration 0019 separate and replace its defaults with the owner's 1–7 day/free-delivery/30-day-return/no-extra-FX-fee wording.
3. Rehearse the migration against a disposable Neon branch or PostgreSQL 18 CI database. Confirm no destructive or data-loss effects.
4. Apply approved additive schema migrations to Production main and verify every migration postcondition.
5. Prepare a catalogue-only transfer manifest for the 8 Preview product records and 10 image metadata rows. Do not include orders or customer data.
6. Resolve every product's supplier, stock, shipping, and image-rights evidence. Keep unverified products unpublished.
7. Validate the Production API, product pages, cart, policy page, Store Manager reads/writes, and email outbox using the Production database.
8. Verify Paystack USD settlement and payment lifecycle before enabling checkout.
9. Assign `shopnexsora.store` to the verified current storefront Production deployment; verify apex and www redirects and all customer routes.
10. Run a final end-to-end launch check before announcing the store.

