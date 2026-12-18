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
- The manager project must serve the existing `admin/` interface at its own root path and route `/api/*` to the existing root API handlers.
- Manager and storefront deployments must be independently deployable and independently rollbackable.

## Authentication constraint

The admin session cookie is host-only, HttpOnly, Secure, and SameSite=Strict. The login endpoint and every protected admin endpoint must execute on the manager hostname so the browser sends the cookie to the correct host. Do not proxy authenticated API calls through the storefront hostname or weaken cookie attributes to make cross-host sessions work.

## Preview configuration

Before the manager project is deployed, inventory the active Preview environment variables by name and scope. Reuse only the active Preview Neon branch connection and the minimum credentials needed by read-only manager features. Never copy Production values into Preview. Never print secret values into logs, issues, or this document.

## Routing acceptance criteria

1. Manager hostname `/` serves `admin/index.html`.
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
- Manager-only routing uses ordered Vercel `routes`: root first maps to `/admin/index.html`, then API paths map to the shared `/api/index` dispatcher. The storefront project's routing file and production domain were not changed.
- Manager project has only the populated Preview Neon branch connection configured; it does not use the Production Neon main database.
- Verified on the manager branch deployment: root HTML, admin CSS and admin JS return HTTP 200 and root HTML contains the private owner login interface.
- Verified storefront safety: `https://shopnexsora.store/` returns HTTP 200 and serves the storefront homepage.
- The first manager deployment preceded the database variable; a new Git-triggered deployment is required to load that variable and complete API/authentication checks.
- Remaining acceptance checks: unauthenticated session must return 401 (not 503), protected admin API must return 401, owner login/session refresh/logout must be tested, and the stable project hostname must be confirmed to point to the corrected manager deployment.

This document records implementation progress. It does not claim full authentication acceptance until the remaining checks above pass.

- Project-level routing rule promoted on the manager project only: `store-manager-root` maps `/` to `/admin/index.html` (live route version `fd2db902-5bbc-4274-93c2-b6eadba79c48`). This fixes the stable `nexsora-store-manager.vercel.app` hostname without touching the storefront project.
- Stable manager hostname root now returns the owner login HTML; manager CSS returns HTTP 200. The separate branch hostname also serves the manager HTML and assets.
- Manager `GET /api/admin/auth/session` and `GET /api/admin/auth/setup-status` currently return HTTP 503 because the deployed manager revisions predate the newly added database environment variable. The API handlers are reached, but the deployment must be rebuilt to load the Preview DB connection.
- Vercel rejected the required redeployment with HTTP 402: free daily API deployment limit reached (`api-deployments-free-per-day`), retry window 24 hours. Local Vercel CLI is not installed, so the mapped CLI fallback is unavailable. No billing or plan changes were made.
- After quota reset, redeploy the latest commit on `feat/nexsora-manager-host-runtime` in the manager project. Then re-run session and setup-status checks; expected results are 401 for an unauthenticated session and 200 for setup status. Only after that test the owner login, refresh persistence and logout.

