# NEXSORA migration integrity manifest

Status: **design/preflight only — no migration runner is authorized by this document**.

Source branch: `engineering/preview-sandbox-checkout`
Source revision inspected: `c23af534353cb75bbf04f4ea4f8dbc5927c34f2a`
Migration directory: `database/migrations/`

## Integrity and execution contract

1. Resolve every migration path from the pinned source revision; never follow a moving branch name during an execution.
2. Verify the Git blob object ID listed below against the blob at that revision. These are Git SHA-1 blob IDs, not SHA-256 file digests.
3. Before any DDL, establish the exact Neon project, branch ID, database, role, and environment classification from independently verified connection metadata. A database name or branch label alone is insufficient.
4. Refuse execution when the target is Production, the target cannot be positively identified, the source revision differs, any blob ID differs, or an earlier migration has an unknown/partial state.
5. There is no migration ledger table in the observed baseline. Do not infer execution state from filenames or application schema alone. Record each migration only after its postconditions are independently verified.
6. Execute one migration at a time in a transaction where PostgreSQL supports transactional DDL. On error, stop; do not automatically retry or advance.
7. Before execution, require a verified restorable backup and a disposable rehearsal target with matching baseline schema. Never use an existing populated Preview, backup, staging, or Production branch as a substitute without explicit authorization.
8. Postconditions must check exact columns, nullability, defaults, constraints, indexes, table definitions, and data backfill invariants—not merely object names.
9. A failed or interrupted migration must be classified as `not_started`, `applied_and_verified`, or `partial_or_unknown`. The last state is a hard stop requiring manual reconciliation.
10. The first implementation of any runner must be dry-run by default. A real execution mode must require an explicit target allow-list and a separate operator-supplied approval token; no implicit Production mode.

## Ordered source manifest

The identifiers below are Git blob SHA-1 values returned by GitHub for the exact files at the inspected source revision. The first 18 migration files are verified against the pinned commit; migration 0019 is pinned independently by its exact blob SHA-1 because it was added after that commit.

| Order | Migration file | Git blob SHA-1 | Execution hazard / verification focus |
|---:|---|---|---|
| 0005 | `0005_optional_product_image_rights_source.sql` | `9e57adfab2c8ef4e516c150f79b58ef925cfbdbe` | Drops NOT NULL from `product_images.rights_source`; verify column remains present and nullable. |
| 0006 | `0006_owner_controlled_product_publication.sql` | `921869f7a21b6b4b95343ca5999cb0be7ea6c642` | Drops `products_check1` with IF EXISTS; verify only the intended constraint is absent. |
| 0007 | `0007_manual_fulfilment_metadata.sql` | `e61adb822cb42e11dd8d29110944955d72d1ea69` | Adds seven optional fulfilment columns; verify exact types and nullability. |
| 0008 | `0008_private_supplier_inventory.sql` | `7ef1f5d4a27af9e239bc056fda2fcf168f511602` | Adds columns IF NOT EXISTS but adds CHECK without a guard; partial rerun hazard. Verify nonnegative CHECK. |
| 0009 | `0009_homepage_media.sql` | `68afcd67cff64959febbc626eea5f470ff5ea60c` | Creates singleton homepage content table and inserts row; verify FK, defaults and exactly one singleton row. |
| 0010 | `0010_optional_product_variants.sql` | `55e6f720c19900b5bc98381c7f71b47ff34a2f1f` | Adds variants and order-item snapshots without existence guards; verify JSON array default/check and snapshot columns. |
| 0011 | `0011_dual_payment_providers.sql` | `434b1edb857ab20bb7a9e6457cfb43185097597b` | Backfills order payment minor units, adds unguarded CHECKs and creates payment_attempts/indexes; highest-risk partial rerun. Verify backfill totals and uniqueness. |
| 0012 | `0012_checkout_attempt_limits.sql` | `d21a1dd1f679e10586a43725cee9db80ac774ba6` | Creates limiter table/index IF NOT EXISTS; verify PK, attempts CHECK and index definition. |
| 0013 | `0013_customer_delivery_contact.sql` | `39e3f90dbb1cdafa4bce5480f4cec1b80306a8db` | Adds nullable customer_phone; verify type and nullability. |
| 0014 | `0014_order_email_notifications.sql` | `233b100ebf774d87f8cc42ae0f5960ee4b2f7bfa` | Creates outbox, FK, unique order/event constraint and partial retry index; verify exact definitions. |
| 0015 | `0015_homepage_social_links.sql` | `232b6b09e9236f22bbb79216fe354cf530a2ccf3` | Adds owner-managed social links JSONB and object CHECK; verify defaults and constraint. |
| 0016 | `0016_cj_product_variant_mappings.sql` | `d5b3a400dead1fc50f98120e070e1bf88a02e80a` | Creates CJ product/variant mapping table and unique/index constraints; verify FK and variant uniqueness. |
| 0017 | `0017_cj_destination_shipping_quotes.sql` | `52dc0d97c8b2840749d530fd5bda7cfe02183be1` | Creates destination-specific CJ shipping quote history and indexes; verify country, range and weight checks. |
| 0018 | `0018_cj_inventory_source_split.sql` | `51952fbc8c15860570f88b1c5666586be5eb84e0` | Separates CJ warehouse and factory stock quantities; verify nonnegative checks and inventory timestamp index. |
| 0019 | `0019_seed_default_store_policies.sql` | `3850d686caab675dfa9ed3350eca94ceabf46775` | Inserts five published customer-policy defaults only when their keys are absent; never overwrites owner-managed policy content. The shipping default states a 1–14 day delivery estimate; the returns default assigns return shipping to the customer, subject to mandatory consumer law; terms disclose no store-added delivery fee, FX markup or checkout tax. |

## Known dependency and baseline constraints

- The inspected default Neon `main` baseline contains core tables from earlier migrations, but lacks the 0005–0019 release additions listed above. Its `store_policies` table exists but contains zero rows.
- The populated Preview schema contains the later objects through migration 0018 and already has five owner-managed published policy rows. Migration 0019 uses `ON CONFLICT DO NOTHING` and must not overwrite those rows. Preview is not a rehearsal target and must not be modified for migration testing.
- Migration 0011 expects the legacy order amount columns `subtotal_usd_cents`, `shipping_usd_cents`, `tax_usd_cents`, and `total_usd_cents` to exist.
- Migration 0009 references `admin_users(id)`; that core table must exist before execution.
- Migrations 0008, 0010, 0011, 0015, 0016, 0017, and 0018 contain unguarded constraint/table/column additions. Migration 0019 is an idempotent policy seed using `ON CONFLICT DO NOTHING`. A partially applied sequence must not be replayed as a whole.
- No `schema_migrations` table or repository migration runner was found during the inspected audit. Do not add an execution ledger retroactively without reconciling existing schema state first.

## Required dry-run output

A dry-run must emit, without connecting to a write-capable Production target:

- pinned source commit and each verified blob ID;
- target Neon project/branch/database identity and environment classification;
- observed baseline object inventory;
- ordered SQL statements and transaction boundaries;
- precondition results and predicted postconditions;
- backup identifier and restore-verification evidence;
- explicit refusal reason for any unknown, mismatched, or Production target.

## Release gate

This manifest does **not** authorize applying migrations. Production remains blocked until the endpoint identity is independently proven, a disposable rehearsal branch is available, all fifteen release migrations (0005–0019) pass rehearsal and postcondition checks, rollback/restore is proven, and the release owner explicitly authorizes the exact target.
