-- NEXSORA migration-state classifier (read-only)
-- Scope: public schema and required policy seeds, migrations 0005-0025 (21 release deltas). The runner separately verifies all 25 source files 0001-0025.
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
    to_regclass('public.order_email_notifications') IS NOT NULL AS email_outbox_exists,
    to_regclass('public.product_supplier_mappings') IS NOT NULL AS cj_mappings_exists,
    to_regclass('public.cj_shipping_quotes') IS NOT NULL AS cj_shipping_quotes_exists,
    to_regclass('public.cj_supplier_order_drafts') IS NOT NULL AS cj_supplier_order_drafts_exists,
    to_regclass('public.cj_order_freight_quotes') IS NOT NULL AS cj_order_freight_quotes_exists,
    to_regclass('public.product_videos') IS NOT NULL AS product_videos_exists,
    to_regclass('public.product_media_cleanup_jobs') IS NOT NULL AS media_cleanup_jobs_exists,
    to_regclass('public.cj_api_request_gate') IS NOT NULL AS cj_api_request_gate_exists,
    to_regclass('public.store_policies') IS NOT NULL AS store_policies_exists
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
    (SELECT count(*) = 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='orders' AND column_name='customer_phone' AND data_type='text' AND is_nullable='YES') AS customer_phone_ok,
    (SELECT count(*) = 5 FROM public.store_policies
      WHERE policy_key IN ('shipping','returns','privacy','terms','contact')
        AND is_published = true AND length(btrim(body)) > 0) AS policy_defaults_ok,
    (SELECT count(*) = 1 FROM public.store_policies
      WHERE policy_key='shipping' AND is_published=true
        AND position('1–7 days' in body) > 0
        AND position('cj-owned warehouse' in lower(body)) > 0) AS shipping_estimate_ok,
    (SELECT count(*) = 1 FROM public.store_policies
      WHERE policy_key='shipping' AND is_published=true
        AND position('1–14 days' in body) > 0
        AND position('factory-sourced inventory' in lower(body)) > 0) AS shipping_factory_window_ok,
    (SELECT count(*) = 1 FROM public.store_policies
      WHERE policy_key='shipping' AND is_published=true
        AND position('NEXSORA offers free delivery' in body) > 0) AS shipping_free_delivery_ok,
    (SELECT count(*) = 1 FROM public.store_policies
      WHERE policy_key='contact' AND is_published=true
        AND position('hello@shopnexsora.store' in body) > 0) AS contact_email_ok,
    (SELECT count(*) = 1 FROM public.store_policies
      WHERE policy_key='returns' AND is_published=true
        AND (position('30 days' in lower(body)) > 0 OR position('30-day' in lower(body)) > 0)) AS returns_30_days_ok,
    (SELECT count(*) = 1 FROM public.store_policies
      WHERE policy_key='returns' AND is_published=true
        AND (position('nexsora covers reasonable return shipping costs' in lower(body)) > 0
          OR position('nexsora will cover reasonable return shipping costs' in lower(body)) > 0)) AS returns_nexsora_pays_ok,
    (SELECT count(*) = 1 FROM public.store_policies
      WHERE policy_key='terms' AND is_published=true
        AND (position('does not add a foreign-exchange markup or store-applied checkout tax' in lower(body)) > 0
          OR position('does not add a separate foreign-exchange markup or store-applied checkout tax' in lower(body)) > 0)) AS terms_no_store_added_fees_ok,
    (SELECT count(*) > 0 FROM public.store_policies
      WHERE policy_key IN ('shipping','returns','privacy','terms','contact')) AS policy_defaults_any,
    (SELECT count(*) >= 12 FROM information_schema.columns WHERE table_schema='public' AND table_name='homepage_content') AS homepage_column_count_ok,
    (SELECT count(*) = 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='homepage_content' AND column_name='social_links' AND data_type='jsonb' AND is_nullable='NO') AS homepage_social_links_column_ok,
    (SELECT count(*) = 4 FROM information_schema.columns WHERE table_schema='public' AND table_name='checkout_attempt_limits') AS checkout_column_count_ok,
    (SELECT count(*) = 14 FROM information_schema.columns WHERE table_schema='public' AND table_name='payment_attempts') AS payment_attempt_column_count_ok,
    (SELECT count(*) = 12 FROM information_schema.columns WHERE table_schema='public' AND table_name='order_email_notifications') AS email_outbox_column_count_ok,
    (SELECT count(*) = 12 FROM information_schema.columns WHERE table_schema='public' AND table_name='cj_shipping_quotes' AND (
      (column_name='product_mapping_id' AND data_type='uuid' AND is_nullable='NO') OR
      (column_name='origin_country' AND data_type='character' AND is_nullable='NO') OR
      (column_name='destination_country' AND data_type='character' AND is_nullable='NO') OR
      (column_name='logistics_name' AND data_type='text' AND is_nullable='NO') OR
      (column_name='shipping_cost_usd_cents' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='estimated_delivery_min_days' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='estimated_delivery_max_days' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='shipment_weight_grams' AND data_type='integer' AND is_nullable='NO') OR
      (column_name='product_properties' AND data_type='jsonb' AND is_nullable='NO') OR
      (column_name='quote_roles' AND data_type='ARRAY' AND is_nullable='NO') OR
      (column_name='quoted_at' AND data_type='timestamp with time zone' AND is_nullable='NO') OR
      (column_name='expires_at' AND data_type='timestamp with time zone' AND is_nullable='YES')
    )) AS cj_shipping_quote_columns_ok,
    (SELECT count(*) = 9 FROM information_schema.columns WHERE table_schema='public' AND table_name='cj_supplier_order_drafts') AS cj_order_draft_columns_ok,
    (SELECT count(*) = 17 FROM information_schema.columns WHERE table_schema='public' AND table_name='cj_order_freight_quotes') AS cj_order_freight_columns_ok,
    (SELECT count(*) = 7 FROM information_schema.columns WHERE table_schema='public' AND table_name='product_videos') AS product_videos_columns_ok,
    (SELECT count(*) = 11 FROM information_schema.columns WHERE table_schema='public' AND table_name='product_media_cleanup_jobs') AS media_cleanup_jobs_columns_ok,
    (SELECT count(*) = 3 FROM information_schema.columns WHERE table_schema='public' AND table_name='cj_api_request_gate') AS cj_api_gate_columns_ok,
    (SELECT count(*) = 5 FROM information_schema.columns WHERE table_schema='public' AND table_name='product_supplier_mappings' AND (
      (column_name='supplier_cj_stock_quantity' AND data_type='integer' AND is_nullable='YES') OR
      (column_name='supplier_factory_stock_quantity' AND data_type='integer' AND is_nullable='YES') OR
      (column_name='supplier_inventory_country' AND data_type='character' AND is_nullable='YES') OR
      (column_name='supplier_inventory_warehouse_name' AND data_type='text' AND is_nullable='YES') OR
      (column_name='supplier_inventory_checked_at' AND data_type='timestamp with time zone' AND is_nullable='YES')
    )) AS cj_inventory_source_columns_ok
),
constraint_flags AS (
  SELECT
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.products') AND conname='products_check1') AS products_check1_exists,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.products') AND conname='products_supplier_stock_quantity_nonnegative' AND pg_get_constraintdef(oid, true) = 'CHECK (supplier_stock_quantity IS NULL OR supplier_stock_quantity >= 0)') AS supplier_stock_check_ok,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.products') AND conname='products_variants_array_check' AND pg_get_constraintdef(oid, true) = 'CHECK (jsonb_typeof(variants) = ''array''::text)') AS variants_check_ok,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.product_videos') AND contype='u') AS product_video_product_unique_ok,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.cj_api_request_gate') AND contype='p') AS cj_api_gate_pk_ok,
    NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.product_supplier_mappings') AND conname='product_supplier_mappings_supplier_code_supplier_variant_id_key') AS cj_mapping_legacy_supplier_constraint_removed_ok,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.homepage_content') AND conname='homepage_content_id_check') AS homepage_singleton_check_exists,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.homepage_content') AND conname='homepage_content_updated_by_fkey') AS homepage_admin_fk_exists,
    EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid=to_regclass('public.homepage_content') AND conname='homepage_content_social_links_object' AND pg_get_constraintdef(oid, true) = 'CHECK (jsonb_typeof(social_links) = ''object''::text)') AS homepage_social_links_check_ok,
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
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='order_email_notifications_retry_idx' AND pg_get_indexdef(i.oid) LIKE '%WHERE (status = ANY%') AS email_retry_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_supplier_mappings_product_idx') AS cj_mapping_product_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_supplier_mappings_store_variant_unique') AS cj_mapping_variant_index_legacy_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_supplier_mappings_default_variant_unique') AS cj_mapping_default_index_legacy_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_supplier_mappings_active_supplier_variant_unique') AS cj_mapping_active_supplier_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_supplier_mappings_active_store_variant_unique') AS cj_mapping_active_store_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_supplier_mappings_active_default_variant_unique') AS cj_mapping_active_default_index_ok,
    NOT EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname IN ('product_supplier_mappings_store_variant_unique','product_supplier_mappings_default_variant_unique')) AS cj_mapping_legacy_indexes_removed_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='cj_shipping_quotes_mapping_destination_idx') AS cj_shipping_quote_mapping_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='cj_shipping_quotes_expiry_idx') AS cj_shipping_quote_expiry_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='cj_supplier_order_drafts_status_created_idx') AS cj_order_draft_status_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='cj_supplier_order_drafts_destination_idx') AS cj_order_draft_destination_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='cj_order_freight_quotes_order_destination_idx') AS cj_order_freight_order_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='cj_order_freight_quotes_expiry_idx') AS cj_order_freight_expiry_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_supplier_mappings_inventory_checked_idx') AS cj_inventory_checked_index_ok,
    EXISTS (SELECT 1 FROM pg_class i JOIN pg_namespace n ON n.oid=i.relnamespace WHERE n.nspname='public' AND i.relname='product_media_cleanup_pending_idx') AS media_cleanup_pending_index_ok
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
  FROM objects o CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0007','manual fulfilment metadata',o.orders_exists,c.fulfilment_columns_ok,c.fulfilment_columns_ok
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0008','private supplier inventory',o.products_exists,c.supplier_inventory_columns_ok AND k.supplier_stock_check_ok,
    c.supplier_inventory_columns_ok OR k.supplier_stock_check_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0009','homepage media',o.products_exists AND o.admin_users_exists,
    o.homepage_content_exists AND c.homepage_column_count_ok AND k.homepage_singleton_check_exists AND k.homepage_admin_fk_exists,
    o.homepage_content_exists
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0010','optional product variants',o.products_exists AND o.order_items_exists,
    c.variants_column_ok AND c.variant_snapshot_columns_ok AND k.variants_check_ok,
    c.variants_column_ok OR c.variant_snapshot_columns_ok OR k.variants_check_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0011','dual payment providers',o.orders_exists AND o.order_items_exists,
    c.payment_snapshot_columns_ok AND c.payment_attempt_column_count_ok AND o.payment_attempts_exists AND k.payment_order_checks_ok AND k.payment_attempt_checks_ok
      AND i.payment_order_index_ok AND i.payment_provider_index_ok,
    c.payment_snapshot_columns_ok OR o.payment_attempts_exists OR k.payment_order_checks_ok OR k.payment_attempt_checks_ok
      OR i.payment_order_index_ok OR i.payment_provider_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k CROSS JOIN indexes i
  UNION ALL
  SELECT '0012','checkout attempt limits',o.orders_exists,
    o.checkout_limits_exists AND c.checkout_column_count_ok AND k.checkout_attempts_check_exists AND i.checkout_updated_index_ok,
    o.checkout_limits_exists OR k.checkout_attempts_check_exists OR i.checkout_updated_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k CROSS JOIN indexes i
  UNION ALL
  SELECT '0013','customer delivery contact',o.orders_exists,c.customer_phone_ok,c.customer_phone_ok
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0014','transactional email outbox',o.orders_exists,
    o.email_outbox_exists AND c.email_outbox_column_count_ok AND k.email_outbox_checks_ok AND i.email_retry_index_ok,
    o.email_outbox_exists OR k.email_outbox_checks_ok OR i.email_retry_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k CROSS JOIN indexes i
  UNION ALL
  SELECT '0015','owner-managed social profile links',o.homepage_content_exists,
    c.homepage_social_links_column_ok AND k.homepage_social_links_check_ok,
    c.homepage_social_links_column_ok OR k.homepage_social_links_check_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0016','CJ product and variant mappings',o.products_exists,
    o.cj_mappings_exists AND i.cj_mapping_product_index_ok
      AND (i.cj_mapping_variant_index_legacy_ok OR i.cj_mapping_active_store_index_ok)
      AND (i.cj_mapping_default_index_legacy_ok OR i.cj_mapping_active_default_index_ok),
    o.cj_mappings_exists OR i.cj_mapping_product_index_ok OR i.cj_mapping_variant_index_legacy_ok
      OR i.cj_mapping_default_index_legacy_ok OR i.cj_mapping_active_store_index_ok OR i.cj_mapping_active_default_index_ok
  FROM objects o CROSS JOIN indexes i
  UNION ALL
  SELECT '0017','CJ destination-specific shipping quotes',o.cj_mappings_exists,
    o.cj_shipping_quotes_exists AND c.cj_shipping_quote_columns_ok
      AND i.cj_shipping_quote_mapping_index_ok AND i.cj_shipping_quote_expiry_index_ok,
    o.cj_shipping_quotes_exists OR c.cj_shipping_quote_columns_ok
      OR i.cj_shipping_quote_mapping_index_ok OR i.cj_shipping_quote_expiry_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN indexes i
  UNION ALL
  SELECT '0018','CJ inventory source separation',o.cj_mappings_exists,
    c.cj_inventory_source_columns_ok AND i.cj_inventory_checked_index_ok,
    c.cj_inventory_source_columns_ok OR i.cj_inventory_checked_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN indexes i
  UNION ALL
  SELECT '0019','customer-facing policy defaults',o.store_policies_exists,
    c.policy_defaults_ok AND c.shipping_estimate_ok AND c.shipping_factory_window_ok AND c.shipping_free_delivery_ok AND c.contact_email_ok AND c.returns_30_days_ok AND c.returns_nexsora_pays_ok AND c.terms_no_store_added_fees_ok,c.policy_defaults_any
  FROM objects o CROSS JOIN cols c
  UNION ALL
  SELECT '0020','owner-review CJ supplier order drafts',o.cj_shipping_quotes_exists,
    o.cj_supplier_order_drafts_exists AND c.cj_order_draft_columns_ok
      AND i.cj_order_draft_status_index_ok AND i.cj_order_draft_destination_index_ok,
    o.cj_supplier_order_drafts_exists OR c.cj_order_draft_columns_ok
      OR i.cj_order_draft_status_index_ok OR i.cj_order_draft_destination_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN indexes i
  UNION ALL
  SELECT '0021','CJ order-level consolidated freight quotes',o.cj_supplier_order_drafts_exists,
    o.cj_order_freight_quotes_exists AND c.cj_order_freight_columns_ok
      AND i.cj_order_freight_order_index_ok AND i.cj_order_freight_expiry_index_ok,
    o.cj_order_freight_quotes_exists OR c.cj_order_freight_columns_ok
      OR i.cj_order_freight_order_index_ok OR i.cj_order_freight_expiry_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN indexes i
  UNION ALL
  SELECT '0022','optional product demonstration videos',o.products_exists,
    o.product_videos_exists AND c.product_videos_columns_ok AND k.product_video_product_unique_ok,
    o.product_videos_exists OR c.product_videos_columns_ok OR k.product_video_product_unique_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0023','durable product media cleanup queue',o.product_videos_exists AND o.product_images_exists,
    o.media_cleanup_jobs_exists AND c.media_cleanup_jobs_columns_ok AND i.media_cleanup_pending_index_ok,
    o.media_cleanup_jobs_exists OR c.media_cleanup_jobs_columns_ok OR i.media_cleanup_pending_index_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN indexes i
  UNION ALL
  SELECT '0024','CJ mapping replacement with freight history retention',o.cj_mappings_exists,
    i.cj_mapping_active_supplier_index_ok AND i.cj_mapping_active_store_index_ok
      AND i.cj_mapping_active_default_index_ok AND i.cj_mapping_legacy_indexes_removed_ok
      AND k.cj_mapping_legacy_supplier_constraint_removed_ok,
    i.cj_mapping_active_supplier_index_ok OR i.cj_mapping_active_store_index_ok
      OR i.cj_mapping_active_default_index_ok OR i.cj_mapping_legacy_indexes_removed_ok
      OR k.cj_mapping_legacy_supplier_constraint_removed_ok
  FROM objects o CROSS JOIN indexes i CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0025','shared CJ API request pacing',o.cj_mappings_exists,
    o.cj_api_request_gate_exists AND c.cj_api_gate_columns_ok AND k.cj_api_gate_pk_ok,
    o.cj_api_request_gate_exists OR c.cj_api_gate_columns_ok OR k.cj_api_gate_pk_ok
  FROM objects o CROSS JOIN cols c CROSS JOIN constraint_flags k
  UNION ALL
  SELECT '0026','owner policy alignment',o.store_policies_exists,
    c.policy_defaults_ok AND c.shipping_estimate_ok AND c.shipping_factory_window_ok AND c.shipping_free_delivery_ok AND c.contact_email_ok AND c.returns_30_days_ok AND c.returns_nexsora_pays_ok AND c.terms_no_store_added_fees_ok,
    c.policy_defaults_any OR c.shipping_estimate_ok OR c.shipping_free_delivery_ok OR c.contact_email_ok
  FROM objects o CROSS JOIN cols c
),
classified AS (
  SELECT migration, name,
    CASE
      WHEN postcondition_ok THEN 'applied_and_verified'
      WHEN NOT post_any AND precondition_ok THEN 'not_started'
      ELSE 'partial_or_unknown'
    END AS state,
    precondition_ok, postcondition_ok, post_any
  FROM checks
),
sequence_gate AS (
  SELECT
    CASE
      WHEN count(*) FILTER (WHERE state = 'applied_and_verified') = 22
        THEN 'applied_and_verified'
      WHEN count(*) FILTER (WHERE state = 'not_started') = 22
        THEN 'not_started'
      ELSE 'partial_or_unknown'
    END AS state
  FROM classified
)
SELECT migration, name, state, precondition_ok, postcondition_ok, post_any
FROM classified
UNION ALL
SELECT 'SEQUENCE', 'ordered migration chain', state, NULL, NULL, NULL
FROM sequence_gate
ORDER BY migration;
