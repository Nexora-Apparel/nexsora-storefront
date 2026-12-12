-- NEXSORA migration-state classifier (read-only)
-- Scope: public schema, migrations 0005-0014.
-- Run one statement against a positively identified Neon branch.
-- No DDL, DML, row contents, credentials, or customer/admin PII are read.
-- Data backfill and singleton-row checks are separate release gates; this classifies schema only.
-- Conservative rule:
--   applied_and_verified: all migration-specific schema postconditions match.
--   not_started: none of its postcondition markers exist AND its baseline precondition exists.
--   partial_or_unknown: every other state, including missing prerequisites or partial objects.
-- This is a schema classifier, not a migration runner or authorization to migrate.

WITH
objects AS (
  SELECT
    to_regclass('public.products') IS NOT NULL AS products_exists,
    to_regclass('public.product_images') IS NOT NULL AS product_images_exists,
    to_regclass('public.orders') IS NOT NULL AS orders_exists,
    to_regclass('public.order_items') IS NOT NULL AS order_items_exists,
    to_regclass('public.admin_users') IS NOT NULL AS admin_users_exists,
    to_regclass('public.homepage_content') IS NOT NULL AS homepage_content_exists,
    to_regclass('public.payment_attempts') IS NOT NULL AS payment_attempts_exists,
    to_regclass('public.checkout_attempt_limits') IS NOT NULL AS checkout_limits_exists,
    to_regclass('public.order_email_notifications') IS NOT NULL AS email_outbox_exists
),
cols AS (
  SELECT
    (SELECT is_nullable = 'YES' FROM information_schema.columns WHERE table_schema='public' AND table_name='product_images' AND column_name='rights_source') AS rights_source_nullable,
    (SELECT is_nullable = 'NO' FROM information_schema.columns WHERE table_schema='public' AND table_name='product_images' AND column_name='rights_source') AS rights_source_not_null,
    (SELECT count(*) = 7 FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND (
      (column_name='supplier_order_reference' AND data_type='text' AND is_nullable='YES') OR
      (column_name='fulfillment_carrier' AND data_type='text' AND is_nullable='YES') OR
      (column_name='tracking_number' AND data_type='text' AND is_nullable='YES') OR
      (column_name='tracking_url' AND data_type='text' AND is_nullable='YES') OR
      (column_name='fulfillment_notes' AND data_type='text' AND is_nullable='YES') OR
      (column_name='shipped_at' AND data_type='timestamp with time zone' AND is_nullable='YES') OR
      (column_name='delivered_at' AND data_type='timestamp with time zone' AND is_nullable='YES')
    )) AS fulfilment_columns_ok,
    (SELECT count(*) = 2 FROM information_schema.columns WHERE table_schema='public' AND table_name='products' AND (
      (column_name='supplier_stock_quantity' AND data_type='integer' AND is_nullable='YES') OR
      (column_name='supplier_stock_checked_at' AND data_type='timestamp with time zone' AND is_nullable='YES')
    )) AS supplier_inventory_columns_ok,
    (SELECT count(*) = 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='products' AND column_name='variants' AND data_type='jsonb' AND is_nullable='NO' AND column_default LIKE '%[]%') AS variants_column_ok,
    (SELECT count(*) = 3 FROM information_schema.columns WHERE table_schema='public' AND table_name='order_items' AND (
      (column_name='product_variant_id_snapshot' AND data_type='text' AND is_nullable='YES') OR
      (column_name='variant_label_snapshot' AND data_type='text' AND is_nullable='YES') OR
      (column_name='variant_sku_snapshot' AND data_type='text' AND is_nullable='YES')
    )) AS variant_snapshot_columns_ok,
    (SELECT count(*) = 9 FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND (
      (column_name='payment_currency' AND data_type='character' AND is_nullable='NO') OR
      (column_name='payment_subtotal_minor' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='payment_shipping_minor' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='payment_tax_minor' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='payment_total_minor' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='fx_rate' AND data_type='numeric' AND is_nullable='YES') OR
      (column_name='fx_source' AND data_type='text' AND is_nullable='YES') OR
      (column_name='fx_quoted_at' AND data_type='timestamp with time zone' AND is_nullable='YES') OR
      (column_name='fx_rounding_rule' AND data_type='text' AND is_nullable='YES')
    )) AS payment_snapshot_columns_ok,
    (SELECT count(*) = 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND column_name='customer_phone' AND data_type='text' AND is_nullable='YES') AS customer_phone_ok
),
constraints AS (
  SELECT
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.products') AND conname='products_check1') AS products_check1_exists,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.products') AND conname='products_supplier_stock_quantity_nonnegative' AND pg_get_constraintdef(oid, true) = 'CHECK (supplier_stock_quantity IS NULL OR supplier_stock_quantity >= 0)') AS supplier_stock_check_ok,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.products') AND conname='products_variants_array_check' AND pg_get_constraintdef(oid, true) = 'CHECK (jsonb_typeof(variants) = ''array''::text)') AS variants_check_ok,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.homepage_content') AND conname='homepage_content_id_check') AS homepage_singleton_check_exists,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.homepage_content') AND conname='homepage_content_updated_by_fkey') AS homepage_admin_fk_exists,
    (SELECT count(*) = 6 FROM pg_constraint WHERE conrelid=to_regclass('public.orders') AND conname IN (
      'orders_payment_currency_check','orders_payment_subtotal_minor_check','orders_payment_shipping_minor_check',
      'orders_payment_tax_minor_check','orders_payment_total_minor_check','orders_fx_snapshot_check'
    )) AS payment_order_checks_ok,
    (SELECT count(*) = 5 FROM pg_constraint WHERE conrelid=to_regclass('public.payment_attempts') AND conname IN (
      'payment_attempts_provider_check','payment_attempts_amount_minor_check','payment_attempts_currency_check',
      'payment_attempts_status_check','payment_attempts_provider_reference_key'
    )) AS payment_attempt_checks_ok,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.checkout_attempt_limits') AND conname='checkout_attempt_limits_attempts_check') AS checkout_attempts_check_exists,
    (SELECT count(*) = 4 FROM pg_constraint WHERE conrelid=to_regclass('public.order_email_notifications') AND conname IN (
      'order_email_notifications_event_type_check','order_email_notifications_status_check',
      'order_email_notifications_attempts_check','order_email_notifications_order_event_unique'
    )) AS email_outbox_checks_ok
),
indexes AS (
  SELECT
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='payment_attempts_order_created_idx' AND pg_get_indexdef(i.oid) LIKE '%(order_id, created_at DESC)%') AS payment_order_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='payment_attempts_provider_status_created_idx' AND pg_get_indexdef(i.oid) LIKE '%(provider, status, created_at DESC)%') AS payment_provider_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='checkout_attempt_limits_updated_idx' AND pg_get_indexdef(i.oid) LIKE '%(updated_at)%') AS checkout_updated_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='order_email_notifications_retry_idx' AND pg_get_indexdef(i.oid) LIKE '%WHERE (status = ANY%') AS email_retry_index_ok
),
checks AS (
  SELECT
    CASE WHEN to_regclass('public.orders') IS NULL THEN false
      ELSE NOT EXISTS (SELECT 1 FROM public.orders WHERE payment_total_minor = 0 AND total_usd_cents > 0)
    END AS payment_backfill_sentinel_ok,
    CASE WHEN to_regclass('public.homepage_content') IS NULL THEN false
      ELSE (SELECT count(*) = 1 FROM public.homepage_content WHERE id = true)
    END AS homepage_singleton_row_ok
),
checks AS (
  SELECT
    '0005' AS migration,
    'optional product image rights source' AS name,
    o.product_images_exists AS precondition_ok,
    coalesce(c.rights_source_nullable, false) AS postcondition_ok,
    coalesce(c.rights_source_nullable, false) AS post_any
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0006','owner-controlled product publication',o.products_exists AND coalesce(k.products_check1_exists,false),
    o.products_exists AND NOT coalesce(k.products_check1_exists,false),
    o.products_exists AND NOT coalesce(k.products_check1_exists,false)
  FROM objects o CROSS JOIN constraints k
  UNION ALL
  SELECT '0007','manual fulfilment metadata',o.orders_exists,c.fulfilment_columns_ok,c.fulfilment_columns_ok
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0008','private supplier inventory',o.products_exists,c.supplier_inventory_columns_ok AND k.supplier_stock_check_ok,
    c.supplier_inventory_columns_ok OR k.supplier_stock_check_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraints k
  UNION ALL
  SELECT '0009','homepage media',o.products_exists AND o.admin_users_exists,
    o.homepage_content_exists AND k.homepage_singleton_check_exists AND k.homepage_admin_fk_exists,
    o.homepage_content_exists
  FROM objects o CROSS JOIN constraints k
  UNION ALL
  SELECT '0010','optional product variants',o.products_exists AND o.order_items_exists,
    c.variants_column_ok AND c.variant_snapshot_columns_ok AND k.variants_check_ok,
    c.variants_column_ok OR c.variant_snapshot_columns_ok OR k.variants_check_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraints k
  UNION ALL
  SELECT '0011','dual payment providers',o.orders_exists AND o.order_items_exists,
    c.payment_snapshot_columns_ok AND o.payment_attempts_exists AND k.payment_order_checks_ok AND k.payment_attempt_checks_ok
      AND i.payment_order_index_ok AND i.payment_provider_index_ok,
    c.payment_snapshot_columns_ok OR o.payment_attempts_exists OR k.payment_order_checks_ok OR k.payment_attempt_checks_ok
      OR i.payment_order_index_ok OR i.payment_provider_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraints k CROSS JOIN indexes i
  UNION ALL
  SELECT '0012','checkout attempt limits',o.orders_exists,
    o.checkout_limits_exists AND k.checkout_attempts_check_exists AND i.checkout_updated_index_ok,
    o.checkout_limits_exists OR k.checkout_attempts_check_exists OR i.checkout_updated_index_ok
  FROM objects o CROSS JOIN constraints k CROSS JOIN indexes i
  UNION ALL
  SELECT '0013','customer delivery contact',o.orders_exists,c.customer_phone_ok,c.customer_phone_ok
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0014','transactional email outbox',o.orders_exists,
    o.email_outbox_exists AND k.email_outbox_checks_ok AND i.email_retry_index_ok,
    o.email_outbox_exists OR k.email_outbox_checks_ok OR i.email_retry_index_ok
  FROM objects o CROSS JOIN constraints k CROSS JOIN indexes i
)
SELECT migration, name,
  CASE
    WHEN postcondition_ok THEN 'applied_and_verified'
    WHEN NOT post_any AND precondition_ok THEN 'not_started'
    ELSE 'partial_or_unknown'
  END AS state,
  precondition_ok,
  postcondition_ok,
  post_any
FROM checks
ORDER BY migrationchecks AS (
  SELECT
    CASE WHEN to_regclass('public.orders') IS NULL THEN false
      ELSE NOT EXISTS (SELECT 1 FROM public.orders WHERE payment_total_minor = 0 AND total_usd_cents > 0)
    END AS payment_backfill_sentinel_ok,
    CASE WHEN to_regclass('public.homepage_content') IS NULL THEN false
      ELSE (SELECT count(*) = 1 FROM public.homepage_content WHERE id = true)
    END AS homepage_singleton_row_ok
),
checks AS (
  SELECT
    '0005' AS migration,
    'optional product image rights source' AS name,
    o.product_images_exists AS precondition_ok,
    coalesce(c.rights_source_nullable, false) AS postcondition_ok,
    coalesce(c.rights_source_nullable, false) AS post_any
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0006','owner-controlled product publication',o.products_exists AND coalesce(k.products_check1_exists,false),
    o.products_exists AND NOT coalesce(k.products_check1_exists,false),
    o.products_exists AND NOT coalesce(k.products_check1_exists,false)
  FROM objects o CROSS JOIN constraints k
  UNION ALL
  SELECT '0007','manual fulfilment metadata',o.orders_exists,c.fulfilment_columns_ok,c.fulfilment_columns_ok
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0008','private supplier inventory',o.products_exists,c.supplier_inventory_columns_ok AND k.supplier_stock_check_ok,
    c.supplier_inventory_columns_ok OR k.supplier_stock_check_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraints k
  UNION ALL
  SELECT '0009','homepage media',o.products_exists AND o.admin_users_exists,
    o.homepage_content_exists AND k.homepage_singleton_check_exists AND k.homepage_admin_fk_exists,
    o.homepage_content_exists
  FROM objects o CROSS JOIN constraints k
  UNION ALL
  SELECT '0010','optional product variants',o.products_exists AND o.order_items_exists,
    c.variants_column_ok AND c.variant_snapshot_columns_ok AND k.variants_check_ok,
    c.variants_column_ok OR c.variant_snapshot_columns_ok OR k.variants_check_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraints k
  UNION ALL
  SELECT '0011','dual payment providers',o.orders_exists AND o.order_items_exists,
    c.payment_snapshot_columns_ok AND o.payment_attempts_exists AND k.payment_order_checks_ok AND k.payment_attempt_checks_ok
      AND i.payment_order_index_ok AND i.payment_provider_index_ok,
    c.payment_snapshot_columns_ok OR o.payment_attempts_exists OR k.payment_order_checks_ok OR k.payment_attempt_checks_ok
      OR i.payment_order_index_ok OR i.payment_provider_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraints k CROSS JOIN indexes i
  UNION ALL
  SELECT '0012','checkout attempt limits',o.orders_exists,
    o.checkout_limits_exists AND k.checkout_attempts_check_exists AND i.checkout_updated_index_ok,
    o.checkout_limits_exists OR k.checkout_attempts_check_exists OR i.checkout_updated_index_ok
  FROM objects o CROSS JOIN constraints k CROSS JOIN indexes i
  UNION ALL
  SELECT '0013','customer delivery contact',o.orders_exists,c.customer_phone_ok,c.customer_phone_ok
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0014','transactional email outbox',o.orders_exists,
    o.email_outbox_exists AND k.email_outbox_checks_ok AND i.email_retry_index_ok,
    o.email_outbox_exists OR k.email_outbox_checks_ok OR i.email_retry_index_ok
  FROM objects o CROSS JOIN constraints k CROSS JOIN indexes i
)
SELECT migration, name,
  CASE
    WHEN postcondition_ok THEN 'applied_and_verified'
    WHEN NOT post_any AND precondition_ok THEN 'not_started'
    ELSE 'partial_or_unknown'
  END AS state,
  precondition_ok,
  postcondition_ok,
  post_any
FROM checks
ORDER BY migration;
