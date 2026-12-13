# NEXSORA database isolation and Production identity audit — 2026-12-13

## Status

- The isolated diagnostic Preview database is verified.
- The Neon `main` branch is verified reachable through Neon SQL tools.
- Preview-to-Production database sharing was detected and corrected for every currently READY Preview branch.
- Production runtime identity is NOT verified. Production is not serving the current storefront code, so a safe runtime query cannot be made there yet.

## Evidence

### Neon Production branch

- Neon project: `purple-band-73189338`
- Branch: `main` (`br-sparkling-scene-aw9rrrrt`)
- Neon marks it `default=true`, `primary=true`, `creation_source=vercel_marketplace`.
- Its read/write endpoint is `ep-polished-night-aw8loktb`.
- Read-only statement executed successfully:
  `SELECT current_database(), current_setting('server_version'), current_setting('transaction_read_only')`
- Result: database `neondb`, PostgreSQL `18.7`.
- This proves the Neon main branch is reachable, not that the Vercel Production runtime has connected to it.

### Vercel environment inventory

- The integration-managed `DATABASE_URL`, `POSTGRES_URL`, and `POSTGRES_URL_NON_POOLING` variables were scoped to both Preview and Production.
- With Neon automatic Preview branch creation disabled, a Preview deployment inherited the shared `DATABASE_URL`.
- A live Preview identity query returned `ep-polished-night-aw8loktb`, proving that Preview was reaching the Neon `main` endpoint.

### Preview isolation corrections

1. `diagnostics/shared-db-identity-clean`
   - Branch-scoped sensitive `DATABASE_URL` and `NEXSORA_DATABASE_URL` now point to isolated Neon branch `br-empty-glitter-awejm12e`.
   - Endpoint: `ep-quiet-fire-awn8642q`.
   - Latest deployment: `dpl_7DzzcWATryjson5w5VqFJGrvnMih`.
   - Live identity route returned `connection_verified=true` and `endpoint_id=ep-quiet-fire-awn8642q`.
   - GitHub diagnostic workflow run `49103655803`: success.
   - Source validation run `49103655902`: success.

2. `integration/release-reconciliation`
   - Branch-scoped sensitive `DATABASE_URL` and `NEXSORA_DATABASE_URL` now point to isolated Neon branch `br-orange-breeze-awq3191t`.
   - Endpoint: `ep-sparkling-glade-awuytxhh`.
   - Redeployment: `dpl_2ELVWfHo2Rw6kpJrhWaLaAT6vsEs`, READY.

3. `engineering/preview-sandbox-checkout`
   - Existing branch-scoped database overrides were already present and remain unchanged.

## Production release blockers

- Vercel project reports `live=false`.
- GitHub `main` tree contains only `README.md`.
- Latest Production deployment `dpl_4VWJATntDYWyNrpd5hPqVZw6TmwC` is READY as a deployment object, but its homepage returns HTTP 404.
- The `shopnexsora.store` alias still points to older Production deployment `dpl_BzZPuTyV3fvaqszi29AfNwXTh1pR`, which serves a static “Coming Soon” page with legacy contact details.
- Therefore no valid Production application route exists for a runtime database identity check.
- Do not promote the diagnostic branch or change the Production alias as a workaround.

## Safety

- No Production environment variable values or scopes were changed.
- No Production data was written.
- No migrations or DDL were executed.
- No Neon branches, snapshots, or backups were deleted.
- No custom domain or Cloudflare DNS settings were changed.
