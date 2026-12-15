-- NEXSORA read-only schema preflight for migrations 0005–0019.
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
  to_regclass('public.product_supplier_mappings') AS product_supplier_mappings,
  to_regclass('public.cj_shipping_quotes') AS cj_shipping_quotes,\n  to_regclass('public.store_policies') AS store_policies,
  to_regclass('public.schema_migrations') AS schema_migrations;

-- Required columns and nullability for migrations 0005–0018.
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'product_images' AND column_name = 'rights_source')
    OR (table_name = 'products' AND column_name IN (
      'supplier_stock_quantity', 'supplier_stock_checked_at', 'variants'
    ))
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
    OR (table_name = 'homepage_content' AND column_name = 'social_links')
    OR (table_name = 'product_supplier_mappings' AND column_name IN (
      'supplier_code', 'supplier_product_id', 'supplier_variant_id',
      'supplier_variant_sku', 'store_variant_id', 'supplier_cj_stock_quantity',
      'supplier_factory_stock_quantity', 'supplier_inventory_country',
      'supplier_inventory_warehouse_name', 'supplier_inventory_checked_at'
    ))
    OR (table_name = 'cj_shipping_quotes' AND column_name IN (
      'product_mapping_id', 'origin_country', 'destination_country',
      'logistics_name', 'shipping_cost_usd_cents', 'estimated_delivery_min_days',
      'estimated_delivery_max_days', 'shipment_weight_grams', 'product_properties',
      'quote_roles', 'quoted_at', 'expires_at'
    ))
  )
ORDER BY table_name, column_name;

-- Constraint inventory relevant to migrations 0005–0018.
SELECT
  c.relname AS table_name,
  con.conname AS constraint_name,
  con.contype AS constraint_type,
  pg_get_constraintdef(con.oid) AS definition
FROM pg_constraint con
JOIN pg_class c ON c.oid = con.conrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relname IN (
    'products', 'orders', 'order_items', 'payment_attempts',
    'checkout_attempt_limits', 'order_email_notifications',
    'homepage_content', 'product_supplier_mappings', 'cj_shipping_quotes'
  )
ORDER BY c.relname, con.conname;

-- Index inventory relevant to payment, checkout, email and CJ fulfilment.
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND tablename IN (
    'payment_attempts', 'checkout_attempt_limits',
    'order_email_notifications', 'products',
    'product_supplier_mappings', 'cj_shipping_quotes'
  )
ORDER BY tablename, indexname;

-- This query intentionally reports only object presence, not customer/admin data.


-- Migration 0019 policy-seed verification. Reports keys and status only, not policy bodies.
SELECT policy_key, title, is_published, length(body) AS body_length, updated_at
FROM public.store_policies
WHERE policy_key IN ('shipping','returns','privacy','terms','contact')
ORDER BY policy_key;
