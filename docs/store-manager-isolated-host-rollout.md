# NEXSORA Store Manager — isolated-host rollout

## Non-negotiable release safeguards

- The production storefront remains on `shopnexsora.store`.
- Never replace, detach, or redirect the storefront domain.
- Never promote the populated Preview database to Production.
- Do not copy Production database credentials, payment credentials, email credentials, or checkout flags into a Preview deployment.
- Checkout, order creation, payment providers, and email remain disabled until separately approved.
- The existing storefront deployment and URLs are the rollback baseline.

## Target topology

- Storefront project: existing `nexsora-storefront` project and its current production domain.
- Store Manager project: a separate Vercel project and free `.vercel.app` hostname.
- Both projects use the same repository and the same API implementation; no forked or duplicated business logic.
- Both projects share the same repository-level Vercel routing config. The customer storefront stays at `/`; the Store Manager is served at `/admin/` on its separate hostname. Both projects route `/api/*` to the shared root API handlers.
- Manager and storefront deployments must be independently deployable and independently rollbackable.

## Authentication constraint

The admin session cookie is host-only, HttpOnly, Secure, and SameSite=Strict. The login endpoint and every protected admin endpoint must execute on the manager hostname so the browser sends the cookie to the correct host. Do not proxy authenticated API calls through the storefront hostname or weaken cookie attributes to make cross-host sessions work.

## Preview configuration

Before the manager project is deployed, inventory the active Preview environment variables by name and scope. Reuse only the active Preview Neon branch connection and the minimum credentials needed by read-only manager features. Never copy Production values into Preview. Never print secret values into logs, issues, or this document.

## Routing acceptance criteria

1. Manager hostname `/admin/` serves `admin/index.html`; its `/` may serve the public storefront shell and must never rewrite to the manager.
2. Manager hostname serves `/admin/admin.js` and `/admin/admin.css`.
3. Manager hostname routes `/api/*` to the same API handlers and preserves query strings.
4. Existing storefront hostname continues to serve the storefront homepage and its current assets.
5. Existing storefront `/api/*` behavior is unchanged.
6. No broad catch-all rewrite shadows API routes or static assets.

## Security acceptance criteria

- Unauthenticated `GET /api/admin/auth/session` returns 401.
- Unauthenticated protected admin API requests return 401.
- Login creates a host-only session cookie with HttpOnly, Secure, and SameSite=Strict attributes.
- Session survives refresh on the manager hostname.
- Logout invalidates the session.
- Manager HTML remains noindex/nofollow.
- No owner data, supplier inventory, or credentials are exposed by public routes.

## Rollback

If any manager test fails, disable or roll back only the separate manager project. Do not modify the existing storefront project, its domains, production environment variables, or production database. Keep the known-good storefront deployment and links intact.

## Current baseline

- Repository: `Nexora-Apparel/nexsora-storefront`
- Source branch: `feat/nexsora-product-media-quantity-cj-visual-search`
- Baseline commit: `2bc8ed6f6bbeba3b7766aeec48c914d98166a562`
- Existing storefront project: `nexsora-storefront`
- Existing storefront domain: `shopnexsora.store`
- Existing Preview URL: `https://nexsora-storefront-jtlyqnrrb-nexora-apparel.vercel.app`
- Existing manager path: `/admin/`

## Implementation status — 2026-12-18

- Separate Vercel project created: `nexsora-store-manager`.
- Manager project ID: `prj_yWFHtWc99l2ziOtbxzDZVV5TY6tL`.
- Manager deployment branch: `feat/nexsora-manager-host-runtime`.
- Manager runtime base deployment commit: `7b9a89d7e547f1ae525f3fd6ef5e03edce89def7`.
- Latest manager branch commit: `d193a382288ceb157b5ee0da871ce9a0faa1e1cc` (includes noindex header configuration, entrypoint marker and updated rollout ledger); it has not yet been deployed.
- Separate branch hostname: `https://nexsora-store-manager-git-feat-nexsora-ma-a431da-nexora-apparel.vercel.app`.
- Shared Vercel routing must not rewrite `/` to the manager. Both projects serve the storefront shell at `/`; the manager login is available at `/admin/` on the isolated manager hostname. API paths route through the shared `/api/index` dispatcher. The manager host remains distinct so the host-only admin session cookie is not shared with the storefront domain.
- Manager project has only the populated Preview Neon branch connection configured; it does not use the Production Neon main database.
- Verified on the manager production hostname: `/admin/`, `/admin/admin.js`, and `/admin/admin.css` return HTTP 200; unauthenticated `/api/admin/auth/session` returns 401. The private owner login is at `https://nexsora-store-manager.vercel.app/admin/`.
- Verified storefront safety: `https://shopnexsora.store/` returns HTTP 200 and serves the storefront homepage.
- Production manager deployment has a populated Neon main connection and setup status reports initialized. The next deployment must pick up the safe shared routing config; Vercel's build-rate limit is currently blocking that build.
- Remaining acceptance checks: authenticate with the owner account, verify session refresh and logout, then complete product, inventory, policy and checkout smoke tests., protected admin API must return 401, owner login/session refresh/logout must be tested, and the stable project hostname must be confirmed to point to the corrected manager deployment.

This document records implementation progress. It does not claim full authentication acceptance until the remaining checks above pass.

- Project-level routing rule promoted on the manager project only: `store-manager-root` maps `/` to `/admin/index.html` (live route version `fd2db902-5bbc-4274-93c2-b6eadba79c48`). This fixes the stable `nexsora-store-manager.vercel.app` hostname without touching the storefront project.
- Stable manager hostname root now returns the owner login HTML; manager CSS returns HTTP 200. The separate branch hostname also serves the manager HTML and assets.
- Manager `GET /api/admin/auth/session` and `GET /api/admin/auth/setup-status` currently return HTTP 503 because the deployed manager revisions predate the newly added database environment variable. The API handlers are reached, but the deployment must be rebuilt to load the Preview DB connection.
- Vercel rejected the required redeployment with HTTP 402: free daily API deployment limit reached (`api-deployments-free-per-day`), retry window 24 hours. Local Vercel CLI is not installed, so the mapped CLI fallback is unavailable. No billing or plan changes were made.
- After quota reset, redeploy the latest commit on `feat/nexsora-manager-host-runtime` in the manager project. Then re-run session and setup-status checks; expected results are 401 for an unauthenticated session and 200 for setup status. Only after that test the owner login, refresh persistence and logout.



## Launch audit update — 2026-12-19

- The custom domain is still assigned to the existing storefront project and verified. Do not change its DNS or project assignment.
- The live custom domain currently returns HTTP 200 but still serves the older "Coming soon" shell; its product and policy routes return 404. This is a production release gap, not a DNS outage.
- The isolated manager production hostname serves the login interface at `/admin/`; its static assets return 200 and unauthenticated session API returns 401.
- The previous shared `vercel.json` root rewrite sent `/` to `/admin/index.html` for both Vercel projects, and its global `X-Robots-Tag: noindex` header also suppressed storefront indexing. Both unsafe rules have now been removed on the feature branch; `/` remains the customer storefront, the manager is explicitly served at `/admin/`, and only the manager document's own meta tag sets noindex.
- Latest source-validation CI run `50538038132` passed Node tests and PostgreSQL 18 migration rehearsal. Vercel builds are currently rate-limited on the free account.
- Production catalogue contains 8 records: 6 drafts and 2 archived. No product is published. All 10 product image records remain without rights verification.
- Steamer has one verified CJ mapping and cost $4.71; water dispenser has two verified mappings and cost $4.09, but its CJ-owned stock is zero and the available factory stock is not dispatch-ready warehouse stock. Three supplier mappings remain pending.
- Production orders and payment attempts are both zero. One active admin account exists. Paystack USD acceptance/settlement is still unverified; checkout remains fail-closed.
- Store policy records now include free delivery, separate CJ-warehouse (1–7 day) and factory-sourced (1–14 day) windows, 30-day returns, NEXSORA-paid reasonable return shipping for approved returns, no store-added FX markup or checkout tax, and the current support email.
- Next release gates: deploy the routing correction when Vercel quota resets; validate the public storefront routes on a fresh deployment; verify image rights; resolve product-level supplier/shipping margins; verify owner sign-in; and complete payment settlement checks before enabling checkout.
