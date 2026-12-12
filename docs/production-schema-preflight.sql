-- NEXSORA read-only schema preflight
-- Run only after the operator has independently confirmed the target database.
-- This file performs SELECT/catalog inspection only. It does not mutate data or schema.

SELECT
  current_database() AS database_name,
  current_schema() AS current_schema,
  current_setting('server_version') AS postgres_version,
  to_regclass('public.admin_users') AS admin_users,
  to_regclass('public.products') AS products,
  to_regclass('public.product_images') AS product_images,
  to_regclass('public.orders') AS orders,
  to_regclass('public.order_items') AS order_items,
  to_regclass('public.homepage_content') AS homepage_content,
  to_regclass('public.payment_attempts') AS payment_attempts,
  to_regclass('public.checkout_attempt_limits') AS checkout_attempt_limits,
  to_regclass('public.order_email_notifications') AS order_email_notifications,
  to_regclass('public.schema_migrations') AS schema_migrations;

-- Required columns for the 0005-0014 application schema.
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'product_images' AND column_name = 'rights_source')
    OR (table_name = 'products' AND column_name IN ('supplier_stock_quantity', 'supplier_stock_checked_at', 'variants'))
    OR (table_name = 'orders' AND column_name IN (
      'supplier_order_reference', 'fulfillment_carrier', 'tracking_number',
      'tracking_url', 'fulfillment_notes', 'shipped_at', 'delivered_at',
      'payment_currency', 'payment_subtotal_minor', 'payment_shipping_minor',
      'payment_tax_minor', 'payment_total_minor', 'fx_rate', 'fx_source',
      'fx_quoted_at', 'fx_rounding_rule', 'customer_phone'
    ))
    OR (table_name = 'order_items' AND column_name IN (
      'product_variant_id_snapshot', 'variant_label_snapshot', 'variant_sku_snapshot'
    ))
  )
ORDER BY table_name, column_name;

-- Constraint inventory relevant to migrations 0005-0014.
SELECT
  c.relname AS table_name,
  con.conname AS constraint_name,
  con.contype AS constraint_type,
  pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN ('products', 'orders', 'order_items', 'payment_attempts', 'checkout_attempt_limits', 'order_email_notifications', 'homepage_content')
ORDER BY c.relname, con.conname;

-- Index inventory relevant to payment, checkout and email idempotency.
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN ('payment_attempts', 'checkout_attempt_limits', 'order_email_notifications', 'products')
ORDER BY tablename, indexname;

-- This query intentionally reports only object presence, not customer/admin data.
