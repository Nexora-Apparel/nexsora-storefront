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

This document is an implementation guardrail, not evidence that the isolated manager project has already been deployed.
