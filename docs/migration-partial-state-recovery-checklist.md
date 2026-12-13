# NEXSORA migration partial-state recovery checklist

Status: **read-only operator guide — not an execution authorization**  
Applies to: canonical migrations 0008, 0010, and 0011  
Source revision reviewed: `32638a9c12957b2fe2454a94632051f4da37b1f8`  
Branch for this document: `engineering/preview-sandbox-checkout`

## Safety rules

- Run these inspection queries only after positively identifying the Neon project, branch ID, database, and environment.
- Queries in this document are read-only. They do not repair, drop, recreate, or alter any object.
- Do not run a migration again merely because its file is present or because one expected object is missing.
- Classify each migration as `not_started`, `applied_and_verified`, or `partial_or_unknown`. Treat the last state as a hard stop.
- Do not use populated Preview, backup, staging, feature, or Production branches as rehearsal targets.
- Do not infer that a successful transaction on one branch authorizes execution on another branch.

## 1. Migration 0008 — private supplier inventory

Canonical file: `database/migrations/0008_private_supplier_inventory.sql`

The migration adds two columns with `IF NOT EXISTS`, then adds the CHECK constraint without an existence guard. A retry after the constraint was created can fail even though the columns already exist.

### Read-only inspection

```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'products'
  AND column_name IN ('supplier_stock_quantity', 'supplier_stock_checked_at')
ORDER BY column_name;

SELECT conname, pg_get_constraintdef(oid, true) AS definition
FROM pg_constraint
WHERE conrelid = 'public.products'::regclass
  AND conname = 'products_supplier_stock_quantity_nonnegative';

SELECT count(*) AS negative_stock_rows
FROM public.products
WHERE supplier_stock_quantity < 0;
```

### Classification

- **Not started:** both columns and the named CHECK are absent, and the baseline `public.products` table exists.
- **Applied and verified:** both columns have the intended integer/timestamptz types and nullable state; the named CHECK definition is exactly `CHECK (supplier_stock_quantity IS NULL OR supplier_stock_quantity >= 0)`; negative stock row count is zero.
- **Partial/unknown:** one column is missing, the constraint is missing or differs, the table is missing, or any negative value exists.

Do not attempt to repair a partial state by dropping the CHECK or columns.

## 2. Migration 0010 — optional product variants

Canonical file: `database/migrations/0010_optional_product_variants.sql`

The migration adds the product JSONB column and CHECK constraint, then adds three order-item snapshot columns. These additions have no existence guards. A retry after any subset has been created can fail.

### Read-only inspection

```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'products' AND column_name = 'variants')
    OR
    (table_name = 'order_items' AND column_name IN (
      'product_variant_id_snapshot',
      'variant_label_snapshot',
      'variant_sku_snapshot'
    ))
  )
ORDER BY table_name, column_name;

SELECT conname, pg_get_constraintdef(oid, true) AS definition
FROM pg_constraint
WHERE conrelid = 'public.products'::regclass
  AND conname = 'products_variants_array_check';

SELECT count(*) AS non_array_variant_rows
FROM public.products
WHERE jsonb_typeof(variants) IS DISTINCT FROM 'array';
```

### Classification

- **Not started:** the variants column, named CHECK, and all three order-item snapshot columns are absent; baseline product and order-item tables exist.
- **Applied and verified:** `products.variants` is NOT NULL JSONB with default `'[]'::jsonb`; the named CHECK definition is exactly `CHECK (jsonb_typeof(variants) = 'array'::text)`; all three snapshot columns are nullable text; non-array row count is zero.
- **Partial/unknown:** any expected column or constraint is missing, has a different definition/type/nullability/default, or the data check fails.

Do not drop a partially created column or constraint to make a retry succeed. Existing variant values and order-item snapshots must be preserved.

## 3. Migration 0011 — dual payment providers

Canonical file: `database/migrations/0011_dual_payment_providers.sql`

This is the highest-risk migration in this group. It:
1. Adds nine payment/FX snapshot columns to `public.orders`.
2. Backfills payment minor-unit fields from legacy USD-cent fields where `payment_total_minor = 0 AND total_usd_cents > 0`.
3. Adds six order CHECK constraints without existence guards.
4. Creates `public.payment_attempts` without `IF NOT EXISTS`.
5. Creates two indexes without `IF NOT EXISTS`.

The backfill is a data mutation. A zero count from one invariant is not sufficient to prove the entire migration completed.

### Read-only inspection: order columns

```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'orders'
  AND column_name IN (
    'payment_currency',
    'payment_subtotal_minor',
    'payment_shipping_minor',
    'payment_tax_minor',
    'payment_total_minor',
    'fx_rate',
    'fx_source',
    'fx_quoted_at',
    'fx_rounding_rule'
  )
ORDER BY column_name;
```

### Read-only inspection: payment constraints

```sql
SELECT conname, pg_get_constraintdef(oid, true) AS definition
FROM pg_constraint
WHERE conrelid = 'public.orders'::regclass
  AND conname IN (
    'orders_payment_currency_check',
    'orders_payment_subtotal_minor_check',
    'orders_payment_shipping_minor_check',
    'orders_payment_tax_minor_check',
    'orders_payment_total_minor_check',
    'orders_fx_snapshot_check'
  )
ORDER BY conname;
```

### Read-only inspection: payment_attempts table and indexes

```sql
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'payment_attempts'
ORDER BY ordinal_position;

SELECT conname, pg_get_constraintdef(oid, true) AS definition
FROM pg_constraint
WHERE conrelid = 'public.payment_attempts'::regclass
ORDER BY conname;

SELECT indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename = 'payment_attempts'
ORDER BY indexname;
```

### Read-only inspection: backfill and amount invariants

```sql
-- Rows that still match the original migration's backfill predicate.
SELECT count(*) AS remaining_backfill_candidates
FROM public.orders
WHERE payment_total_minor = 0
  AND total_usd_cents > 0;

-- USD rows where the new snapshot total does not match the legacy USD cents.
SELECT count(*) AS usd_snapshot_mismatches
FROM public.orders
WHERE payment_currency = 'USD'
  AND payment_total_minor <> total_usd_cents;

-- Negative values are prohibited by the intended constraints.
SELECT count(*) AS negative_payment_snapshots
FROM public.orders
WHERE payment_subtotal_minor < 0
   OR payment_shipping_minor < 0
   OR payment_tax_minor < 0
   OR payment_total_minor < 0;

-- Preserve legacy order amounts: inspect only aggregate mismatch counts.
SELECT count(*) AS legacy_amount_null_mismatches
FROM public.orders
WHERE subtotal_usd_cents IS NULL
   OR shipping_usd_cents IS NULL
   OR tax_usd_cents IS NULL
   OR total_usd_cents IS NULL;
```

The USD equality check above is a conservative invariant for the reviewed migration baseline; investigate any non-USD historical rows separately rather than coercing them into USD assumptions. The migration copies legacy USD cents into the parallel minor-unit snapshot fields. It must not rewrite the legacy amount columns.

### Classification

- **Not started:** none of the nine snapshot columns, six named constraints, `payment_attempts` table, or its two indexes exist; required legacy order amount columns and baseline `public.orders`/`public.order_items` tables exist.
- **Applied and verified:** all nine columns have exact intended definitions; all six named CHECK constraints match the canonical SQL; `payment_attempts` has the full canonical columns, PK/FK/unique/check constraints; both indexes match the canonical definitions; backfill candidates, negative snapshots, and applicable USD mismatches are zero; legacy amount columns remain intact.
- **Partial/unknown:** any object is missing or differs, any invariant fails, or the table/constraint/index set cannot be positively reconciled.

Do not recreate the table, indexes, or constraints automatically. Do not re-run the backfill or alter order amounts as an improvised repair. Capture the exact object definitions and aggregate invariant results, then prepare a separately reviewed, target-specific recovery plan.

## 4. Cross-migration sequence gate

The three migrations above are not independent. Their required order is 0008, then 0010, then 0011, within the full ordered chain 0005–0014. A later migration being present while an earlier migration is absent is a partial/unknown sequence, not permission to skip forward.

Before any future rehearsal:

1. Confirm all ten canonical Git blob IDs against the pinned source commit.
2. Confirm the target is a disposable clone of the exact intended baseline.
3. Record the baseline schema inventory and relevant aggregate data invariants.
4. Execute one migration at a time, transactionally where supported, with explicit postconditions.
5. Stop immediately on an error or any unexpected pre/postcondition.
6. Verify the full sequence and data invariants from a fresh read-only connection.
7. Preserve the rehearsal target and evidence; do not promote it to Production.

## 5. Current project decision

As of the audit on 2026-12-13, Neon is at its Free-plan limit of 10 active branches, has no snapshots, and no existing branch is approved as a disposable rehearsal target. Production endpoint-to-branch mapping also remains unproven because the integration-managed hostname is hidden in non-decrypting metadata.

**Decision remains NO-GO for migration execution.** This guide adds inspection and recovery discipline only. It does not create capacity, identify Production credentials, authorize a branch mutation, or authorize SQL writes.
