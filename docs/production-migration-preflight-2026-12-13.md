# NEXSORA Production migration preflight — 2026-12-13

**Decision: NO-GO for Production migration execution.**  
This is a read-only schema audit and release plan. It does not authorize DDL, DML, a Production deployment, or payment activation.

## Target identity

- Neon project: `purple-band-73189338`
- Default branch: `main`
- Branch ID: `br-sparkling-scene-aw9rrrrt`
- Neon endpoint ID: `ep-polished-night-aw8loktb`
- PostgreSQL: `18.7`
- The branch is marked default and primary by Neon.
- The exact effective Vercel Production runtime endpoint remains unproven. Integration configuration metadata confirms the Neon resource is attached to the Vercel project, but does not reveal the effective Production connection without decrypting a secret. No secret was decrypted.

## Read-only baseline

Only SELECT and PostgreSQL catalog queries were run.

- Public tables: 13.
- Row counts: `orders=0`, `products=0`, `admin_users=0`, `reviews=0`, `store_policies=0`.
- `payment_attempts`, `checkout_attempt_limits`, `homepage_content`, and `order_email_notifications` do not exist.
- `product_images.rights_source` is still NOT NULL.
- `products_check1` still exists.
- The 0007 fulfilment columns, 0008 supplier inventory columns, 0010 variants and order-item snapshots, 0011 payment snapshots, and 0013 customer phone are absent.
- `schema_migrations` does not exist; migration state must be established from exact schema postconditions, not filenames or assumed history.

## Migration-state classifier result

A read-only classifier checked migration-specific columns, tables, constraints, and indexes. All results below were `not_started`; the ordered chain was also `not_started`.

| Migration | Purpose | Neon main state |
|---|---|---|
| 0005 | Optional product image rights source | not_started |
| 0006 | Owner-controlled product publication | not_started |
| 0007 | Manual fulfilment metadata | not_started |
| 0008 | Private supplier inventory | not_started |
| 0009 | Homepage media | not_started |
| 0010 | Optional product variants | not_started |
| 0011 | Dual payment providers | not_started |
| 0012 | Checkout attempt limits | not_started |
| 0013 | Customer delivery contact | not_started |
| 0014 | Transactional email outbox | not_started |
| Sequence | Ordered 0005–0014 chain | not_started |

## Migration hazards

- **0005:** drops NOT NULL on `product_images.rights_source`.
- **0006:** drops `products_check1` with IF EXISTS.
- **0007:** adds seven optional fulfilment/tracking columns.
- **0008:** adds supplier inventory columns, then an unguarded CHECK constraint. Partial rerun hazard.
- **0009:** creates `homepage_content`, adds an admin FK, and inserts a singleton row.
- **0010:** adds variants and order-item snapshot columns and a CHECK without existence guards. Partial rerun hazard.
- **0011:** backfills payment minor-unit snapshots from legacy USD columns, adds unguarded CHECK constraints, creates `payment_attempts`, and adds indexes. Highest-risk partial-rerun hazard.
- **0012:** creates checkout-attempt limiter table and index.
- **0013:** adds nullable `customer_phone`.
- **0014:** creates the transactional email outbox, order/event uniqueness, and partial retry index.

Do not blindly replay 0008, 0010, or 0011 after an interrupted run. Inspect every expected column, constraint, index, and data invariant before considering recovery.

## Development Preview proof

- Vercel Preview deployment source: `development/storefront-build`.
- Neon branch: `preview/development/storefront-build`, ID `br-wandering-heart-aw72hnsu`, endpoint `ep-mute-voice-awo0sv7g`.
- The runtime's two published product IDs and slugs exactly matched a direct SELECT from that Neon branch.
- Development schema postcondition check returned true for the 0005–0014 feature schema.
- Data counts remained: 3 products, 1 admin, 0 orders, 0 payment attempts.
- Migrations 0013 and 0014 were applied additively to this isolated development Preview branch only. No Production DDL or DML occurred.

## Rehearsal capacity blocker

- Neon reports 10 active branches, the current project branch limit.
- Neon snapshot inventory is empty.
- Existing branches are associated with active Preview, staging, or backup work. None is authorized as disposable or safe to repurpose.
- Do not delete, reset, rename, or repurpose a branch to create capacity without explicit owner direction.
- No migration rehearsal was performed against Neon main or an existing active feature branch.

## Required next gates

1. Establish a genuinely disposable rehearsal target from the confirmed Production baseline, with a restorable backup. Current free-plan branch capacity prevents creating another branch.
2. Rehearse migrations 0005–0014 in order, one file at a time, with exact preconditions and postconditions.
3. Independently verify the effective Vercel Production runtime database endpoint without exposing secrets.
4. Restore and validate the complete application source on `main` through draft PR #6. Keep it unmerged until the migration and runtime gates pass.
5. Keep `NEXSORA_CHECKOUT_READY`, `NEXSORA_ORDER_CREATION_READY`, and `PAYSTACK_NGN_ENABLED` false. Keep Flutterwave disabled.
6. Change the `shopnexsora.store` alias only after a separately validated Production deployment is ready.

## Explicitly unchanged

- No Production schema or data changes.
- No Production environment-variable changes.
- No payment or checkout activation.
- No Vercel alias, custom-domain, or Cloudflare DNS changes.
- No Neon branch or snapshot deletion.


## Ephemeral migration rehearsal added after the read-only audit

- CI now runs the exact 14-file migration sequence against a disposable PostgreSQL 18 service, not Neon.
- Both push run `49105430534` and PR #6 run `49105433537` passed.
- All 14 migration Git blob IDs matched the pinned migration source manifest.
- Migrations 0001–0014 applied in order, one transaction per file. Synthetic legacy USD order backfill and CHECK-constraint rejection tests passed.
- The read-only classifier returned the complete sequence as `applied_and_verified`.
- This proves the ordered migration chain works on clean PostgreSQL 18. It does not prove the effective Vercel Production endpoint or replace a Neon backup/target-specific preflight. No Neon Production writes occurred.


## Production identity probe implementation

A Production-only, disabled-by-default route is now included in the source:
`GET /api/internal/production-db-identity`.

It is gated by Production runtime, Git branch `main`, an explicit enable flag, a 32+ character bearer token, and a configured expected Neon endpoint ID. It runs only `SELECT 1` and returns only the endpoint identifier and match result. The Preview deployment was checked and returned 404. No Production token or enable flag was configured, and no Production deployment was made.

This prepares the safe verification mechanism but does not itself prove Production runtime identity. That proof still requires a controlled Production deployment and one-time invocation.
