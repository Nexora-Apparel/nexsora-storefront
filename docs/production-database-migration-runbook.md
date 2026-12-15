# NEXSORA Production Database Migration Runbook

Status: **Prepared, not approved or executed**  
Prepared: 2026-12-12  
Repository: `Nexora-Apparel/nexsora-storefront`  
Neon project: `purple-band-73189338`  
Observed default branch: `main` (`br-sparkling-scene-aw9rrrrt`)

## 1. Hard safety boundary

This document is a release plan only. No Production migration, data import, owner provisioning, Vercel environment change, DNS change, or Production deployment is authorized by this runbook.

Before any execution, the owner must explicitly approve the exact target branch and change window. Never infer that the Neon default branch is the database used by the current Vercel Production deployment: the Production `DATABASE_URL` endpoint has not been safely matched to a Neon branch.

## 2. Read-only baseline evidence

The Neon default branch currently contains the original Store Manager schema and migrations 0001–0004 effects:

- Core tables include `admin_users`, `products`, `product_images`, `orders`, `order_items`, `reviews`, and `store_policies`.
- `products.dsers_sku` and `products_dsers_sku_unique_idx` exist.
- `review_submission_limits` and `admin_auth_attempt_limits` exist.
- `product_images.rights_source` is still NOT NULL.
- The publication verification check `products_check1` still exists.
- Fulfilment/tracking columns, private supplier inventory, homepage content, variants, payment snapshots/attempts, checkout limits, customer phone, and transactional email outbox are absent.
- `schema_migrations` does not exist; `package.json` defines only the Node test command and no migration runner was found.
- Read-only row counts on the default branch: 0 admin users, 0 products, 0 orders, 0 order items, 0 reviews, 0 product images, 0 published-policy rows in the queried table count. Do not treat this as proof that this branch is Vercel Production's live database until the endpoint is matched.

The populated Preview/rehearsal schema contains the later application objects through migration 0018; Preview already contains five published owner-managed policy rows. PR #3 records migrations 0007–0014 applied to isolated branch `br-raspy-breeze-awtaqco2`; its parent is Neon `main`. Engineering and integration source branches contain the canonical migration files 0001–0019.

## 3. Required migration sequence

Do not replay 0001–0004: their core schema and effects are already present on the observed Neon default branch. Apply the following in numeric order after endpoint identity and baseline checks are confirmed:

| Migration | Purpose | Important effect |
|---|---|---|
| 0005 | Optional product image rights source | Drops NOT NULL on `product_images.rights_source` |
| 0006 | Owner-controlled product publication | Drops `products_check1` |
| 0007 | Manual fulfilment metadata | Adds supplier reference, carrier, tracking, notes and shipped/delivered timestamps |
| 0008 | Private supplier inventory | Adds stock quantity/check timestamp and a nonnegative CHECK |
| 0009 | Homepage media | Creates singleton `homepage_content` and inserts its initial row |
| 0010 | Optional product variants | Adds product variants JSON and order-item variant snapshots |
| 0011 | Dual payment providers | Adds charged-currency/amount and FX snapshots; backfills existing USD order minor units; creates `payment_attempts` and indexes |
| 0012 | Checkout attempt limits | Creates the database-backed checkout limiter and index |
| 0013 | Customer delivery contact | Adds `orders.customer_phone` |
| 0014 | Transactional email notifications | Creates the durable order email outbox and retry index |
| 0015 | Owner-managed social links | Adds validated social profile URLs to the homepage singleton |
| 0016 | CJ product/variant mappings | Creates internal supplier product/variant mappings and uniqueness constraints |
| 0017 | CJ destination shipping quotes | Creates destination-specific internal supplier shipping quote history |
| 0018 | CJ inventory source split | Separates CJ warehouse stock from factory stock; factory quantity is not dispatch-ready stock |
| 0019 | Customer-facing policy defaults | Inserts five published policy records only where a policy key is absent; preserves owner-managed content |

### Re-run hazards

Several original migration files are not fully idempotent:

- 0008 adds `products_supplier_stock_quantity_nonnegative` without `IF NOT EXISTS`.
- 0010 adds columns and a CHECK without existence guards.
- 0011 adds several CHECK constraints without existence guards and creates `payment_attempts` without `IF NOT EXISTS`.

Do not blindly retry a partially completed sequence. Inspect the exact table/column/constraint/index state first. Do not “fix” a partial migration by dropping constraints or tables without a separately reviewed recovery plan.

## 4. Preflight gates before execution

1. Resolve the actual Vercel Production database endpoint without printing, decrypting, or exposing credentials. Compare only the hostname to Neon endpoint metadata. Confirm the exact branch ID and database name.
2. Create and verify a fresh Neon backup branch from that exact target. Preserve it unchanged.
3. Run read-only schema inspection against the exact target and compare it with the baseline above. If it differs, stop and produce a target-specific migration delta.
4. Verify no migration statements have been partially applied; check columns, constraints, indexes, tables and the homepage singleton individually.
5. Confirm the migration SQL hashes match the reviewed canonical files in the engineering branch.
6. Ensure application release flags remain fail-closed while schema work is performed.
7. Apply one migration file at a time, in order, using a transaction per file where supported. Record the exact file hash, execution result, timestamp and target branch in the release ledger.
8. Run post-migration schema checks and application-level tests before any app deployment.

## 5. Post-migration verification

Verify all of the following on the exact target branch:

- `products.supplier_stock_quantity`, `products.supplier_stock_checked_at`, and the nonnegative CHECK exist.
- `products.variants` is JSONB with an array CHECK; order-item variant snapshot columns exist.
- `orders` contains fulfilment/tracking, payment snapshot, FX snapshot and `customer_phone` columns with all expected CHECK constraints.
- `payment_attempts` has provider/reference/idempotency uniqueness, order FK, status/currency/amount constraints and both query indexes.
- `checkout_attempt_limits` exists with its primary key and updated index.
- `homepage_content` has exactly the intended singleton row.
- `order_email_notifications` has its primary key, unique order/event constraint, order FK, state/event checks and retry index.
- `homepage_content.social_links` is non-null JSONB with an object-only CHECK.
- `product_supplier_mappings` has its product FK, CJ-only supplier check, unique supplier-variant mapping and partial unique default/store-variant indexes.
- `cj_shipping_quotes` has its mapping FK, destination/origin checks, delivery-range and positive-weight checks, plus mapping/destination and expiry indexes.
- CJ warehouse and factory stock are stored separately with nonnegative CHECKs; the inventory checked-at index exists.
- `store_policies` contains five published, non-empty defaults for shipping, returns, privacy, terms and contact; existing owner-managed records are preserved.
- Existing order amounts remain unchanged in the original USD-cent columns; the 0011 backfill populates the parallel USD minor-unit snapshot.
- Existing admin/product/order rows and counts are preserved.

## 6. Rollback and recovery

There are no reviewed down migrations for this sequence. Do not attempt a hand-written reverse migration during an incident. The recovery mechanism is the verified pre-change Neon backup/restore workflow, with the exact target branch and application connection state reviewed before restoration. Any restore, branch replacement, connection switch, or destructive SQL requires separate explicit approval.

## 7. Outstanding release blockers

- Production Vercel `DATABASE_URL` hostname-to-Neon-branch mapping is not yet verified.
- No migration runner or `schema_migrations` ledger exists; execution must be controlled and externally recorded.
- Neon currently reports its branch limit reached, so a fresh temporary rehearsal branch could not be created. Existing backup and rehearsal branches must not be repurposed or overwritten to bypass that limit.
- Production owner account count on Neon `main` is currently zero; owner provisioning remains a separate controlled step after database target and release plan approval.
- `shopnexsora.store` currently serves the legacy Coming Soon deployment alias (`dpl_BzZPuTyV3fvaqszi29AfNwXTh1pR`). The newer Production deployment (`dpl_8gaPLmh6hKyvqMTyQ9TfunwXT9Cv`, source commit `e54387c`) is READY but does not own the custom-domain alias. Do not attach the engineering Preview to Production; reassign the custom domain only during the approved launch cutover.



## 8. First-owner bootstrap controls

The existing monolithic Store Manager bootstrap route is `POST /api/admin/auth/setup`. Source review confirms it:

- Requires a same-origin HTTPS request.
- Requires the configured `NEXSORA_ADMIN_SETUP_TOKEN` request header to match the server-side secret using constant-time comparison.
- Enforces an IP-based setup rate limit.
- Accepts a valid email and password of at least 14 characters.
- Creates an `owner` account only when `admin_users` is empty, under a PostgreSQL advisory transaction lock.
- Creates the first session and audit event in the same SQL statement as the owner insert.
- Returns `owner_already_initialized` if an admin already exists.

The public setup-status endpoint reports only whether an admin is initialized. Do not expose, print, or send the setup token in chat. Before Production activation, provision the owner only after the exact Production database endpoint is verified and the owner has securely set the token in the correct Production environment. Use the Production domain after the approved deployment; immediately verify the owner session and then remove the one-time setup token from the environment and redeploy. No owner was created and no token was read or changed during this review.

## 9. Updated Production connection identity investigation — 2026-12-13

Status: **Still unverified; migration remains NO-GO.**

A fresh Vercel environment-variable metadata read was performed with decryption disabled. Only names, target scopes, branch scopes, IDs, and comments were inspected; no secret values were requested or displayed.

Observed connection-variable scopes:

- `DATABASE_URL` (ID `CWxsDBPgkxVkFsgM`) targets **Preview and Production**, with no Git-branch scope or descriptive comment.
- `PGHOST` (ID `FA4c0vv5HxHPjBSa`), `PGDATABASE` (ID `XejoaS4vmHP1FMpl`), and `PGUSER` (ID `bqH3V5VNN6xNLhG3`) also target **Preview and Production**, with no Git-branch scope.
- Engineering sandbox overrides `DATABASE_URL` and `NEXSORA_DATABASE_URL` are scoped only to Preview branch `engineering/preview-sandbox-checkout`; their comments explicitly identify the isolated sandbox database.
- Therefore the previous assumption that `PGHOST` was Production-only is incorrect. It is shared by Preview and Production.
- The Neon default branch remains `main` (`br-sparkling-scene-aw9rrrrt`), but default-branch status alone does not prove that it is the active Vercel Production connection.
- Latest Vercel Production deployment record is `dpl_4VWJATntDYWyNrpd5hPqVZw6TmwC`, built from repository `main` at commit `8d93508c20dd87a1a643206d1c9c55ea727e22df` (initial repository commit). It is not the current engineering monolith.
- Production runtime-log retrieval was unavailable on the Hobby plan because the requested window exceeded its retention. No runtime log evidence identifies the DB host.
- No Production diagnostic endpoint exists in the current deployed initial-commit application. Adding one to Preview alone would not prove the Production target; deploying diagnostic code to Production is a separate release action and has not been authorized.

### Safe next action

Use a one-time, tightly scoped Production diagnostic in a controlled release: server-side code reads the effective database host and returns only a sanitized Neon endpoint identifier/branch match plus database name, never the URL, username, password, query parameters, or customer data. The route must be owner-authenticated or protected by a one-time diagnostic secret, disabled by default, and removed after verification. First deploy and test the diagnostic on Preview; Production deployment and execution require a separate explicit release approval. Until then, do not run any Neon migration or owner bootstrap.

### No changes made during this investigation

No environment variables were decrypted, edited, or redeployed. No database queries, DDL, DML, branch mutations, domain changes, or Production deployment were performed.


## 9. Production runtime database identity check

The protected Production diagnostic is available only on the Production deployment running the `main` branch:

`https://nexsora-storefront-git-main-nexora-apparel.vercel.app/api/internal/production-db-identity`

It requires the existing Production environment variable `NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_TOKEN` as a Bearer token. The endpoint verifies a live database connection and returns only the actual Neon endpoint ID, expected endpoint ID and match status. It does not return the connection string or credentials.

On Windows PowerShell, run `scripts/verify-production-db-identity.ps1`. When prompted, paste the token from the Vercel Production environment. The script uses a hidden secure prompt, sends the token only in the HTTPS Authorization header, prints the sanitized diagnostic response, and clears the temporary token from the PowerShell session.

Expected endpoint is currently `ep-polished-night-aw8loktb` (Neon `main`). If the returned endpoint differs, stop and map that endpoint to its exact Neon branch before changing any database or environment configuration.

After the identity check is complete, set `NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_ENABLED=false`, remove the diagnostic token from Production environment variables, and redeploy the Production branch. Do not leave the temporary diagnostic enabled for public launch.

The existing owner account is present on populated Preview branches, while the observed Production `main` baseline has zero admin users. If the diagnostic confirms Production uses `main`, do not reset or overwrite the Preview owner account. A separate, owner-approved credential-preserving transfer or controlled first-owner bootstrap is required before launch.


## 10. Replacement backup branch audit — 2026-12-15

- The branch previously used as `staging/release-migration-rehearsal-20261211` (`br-small-art-awox8h70`) is no longer in the active Neon branch inventory.
- Its replacement, `backup/pre-migration-production-20261213` (`br-icy-tree-awuah3s1`), is READY and was restored from snapshot `snap-solitary-mouse-aw1rk1dx` of Production `main`. Neon reports restore status `restored` and restored-as `br-sparkling-scene-aw9rrrrt`.
- Read-only schema comparison between the replacement and Production `main` returned an empty diff. Counts for admin users, products, product images, orders, order items, reviews, store policies, support threads, support messages and audit events are all zero on both branches.
- The older `backup/pre-production-release-20261211` (`br-falling-term-awn0m8fz`) remains untouched as a separate earlier recovery point. Neither backup was deleted or repurposed.
- Neon reports 10 active branches; the Free-plan branch limit remains full. The Neon protection operation was rejected because protected branches are not available on this plan. No branch protection setting changed.
- Do not use either backup as a rehearsal target without explicit authorization. CI's ephemeral PostgreSQL 18 rehearsal is green, but a Neon-specific disposable-branch rehearsal remains blocked by branch capacity.


## 11. Cloudflare DNS and Vercel domain-alias audit

- Cloudflare zone `shopnexsora.store` is active. The apex has one A record to Vercel (`76.76.21.21`); `www` has one CNAME to the apex. No duplicate apex A or `www` CNAME records were found.
- The remaining MX/TXT records are distinct Cloudflare Email Routing and Resend sending/authentication records; no duplicate record with the same owner name, type and value was found.
- Vercel project domain inventory contains only `shopnexsora.store` and `nexsora-storefront.vercel.app`; no duplicate project-domain attachment exists.
- Both aliases currently belong to the older Coming Soon deployment `dpl_BzZPuTyV3fvaqszi29AfNwXTh1pR`. The current Production deployment `dpl_8gaPLmh6hKyvqMTyQ9TfunwXT9Cv` has only the `nexsora-storefront-git-main-nexora-apparel.vercel.app` alias.
- Cloudflare has a `www.shopnexsora.store` CNAME, but Vercel does not currently have `www.shopnexsora.store` attached to the project. Add it as a redirect to the apex during the approved domain cutover.
- No Cloudflare DNS records, Vercel project domains, deployment aliases or Production targets were changed during this audit.


## 12. Customer return-shipping policy correction — 2026-12-15

- The populated Preview returns policy previously contained a contradictory statement that NEXSORA would cover return shipping. This did not match the owner's stated policy.
- The Preview row was updated only where the exact old default sentence was present. The public Preview API now confirms that customers are responsible for approved-return shipping, subject to mandatory consumer-law exceptions or a different written arrangement from NEXSORA. The 30-day request period remains intact.
- Migration 0019 was corrected for clean Production seeding. Its Git blob is pinned as `cc53e07a752374022be0f88f7e7386670c80dbc4`; the migration rehearsal and state classifier now fail if the returns default does not assign return shipping to the customer.
- No Production policy records were changed.
- Current Preview deployment for commit `59545ec04066ab01871625dcbd5e3f42e469bbf0` is READY at `https://nexsora-storefront-ctyev915m-nexora-apparel.vercel.app`. Public policy API returns five policies and the corrected returns text.
- CI on that commit: 122/122 Node tests passed; all 19 source-pinned migrations applied on ephemeral PostgreSQL 18; all 15 release deltas passed their postconditions.


## 13. Checkout price and fee disclosure — 2026-12-15

- The existing Terms policy used broad wording about possible provider fees and taxes that did not clearly reflect the owner's current zero-store-added-fee configuration.
- Corrected the Preview Terms row and migration 0019 default: NEXSORA adds no separate delivery fee, FX markup or store-applied checkout tax under the current configuration. Bank/payment-provider charges and destination customs duties/taxes remain clearly distinguished as external charges.
- The migration runner and state classifier now require this Terms disclosure as well as the customer-paid return-shipping statement.
- No Production policy records were changed.


## 14. Production first-owner initialization without resetting the existing password

- The Production `/api/admin/auth/setup-status` endpoint currently reports `initialized=false`; the Production `admin_users` table has no owner row.
- The one-time `NEXSORA_ADMIN_SETUP_TOKEN` is not present in the Production environment. The previously used setup token was deleted; do not reuse it or put a replacement token in source control, a URL, or chat.
- After the Production database endpoint is independently verified and migrations are complete, create a new high-entropy temporary `NEXSORA_ADMIN_SETUP_TOKEN` in Vercel Production. Do not expose or log its value.
- Use the existing Store Manager's first-owner setup flow on the Production deployment with the same owner email and the same password already used for the populated Preview owner account. The setup handler hashes the submitted password with the current scrypt format and only inserts an owner when `admin_users` is empty; it creates the first session and audit event in the same database statement. This preserves the owner's login credentials without copying Preview sessions, orders, products or customer data.
- Verify `/api/admin/auth/setup-status` returns `initialized=true`, sign in through `/admin`, and confirm the session endpoint returns the owner identity.
- Immediately remove `NEXSORA_ADMIN_SETUP_TOKEN` from Production and redeploy. The setup handler will reject further owner creation once the first admin exists.
- Do not run setup against any branch until the Production endpoint identity check confirms the exact target. If the Production database is not Neon `main`, stop and re-evaluate.
