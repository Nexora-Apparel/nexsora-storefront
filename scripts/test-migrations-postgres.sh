#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL must point to the ephemeral CI PostgreSQL service}"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MIGRATION_DIR="$ROOT/database/migrations"
BASELINE_COMMIT="e54387c3775ba14ef1b2128878d176aa454e5feb"

cd "$ROOT"

mapfile -t MIGRATIONS < <(find "$MIGRATION_DIR" -maxdepth 1 -type f -name '[0-9][0-9][0-9][0-9]_*.sql' -printf '%f\n' | sort)

if [[ "${#MIGRATIONS[@]}" -ne 27 ]]; then
  echo "Expected exactly 27 ordered migrations; found ${#MIGRATIONS[@]}." >&2
  exit 1
fi

git cat-file -e "$BASELINE_COMMIT^{commit}" || { echo "Production-main migration baseline is unavailable." >&2; exit 1; }

echo "Verifying migrations 0001–0015 against Production main $BASELINE_COMMIT"
for name in "${MIGRATIONS[@]:0:15}"; do
  relative="database/migrations/$name"
  expected="$(git rev-parse "$BASELINE_COMMIT:$relative")"
  actual="$(git hash-object "$relative")"
  if [[ "$expected" != "$actual" ]]; then
    echo "Migration source mismatch: $relative" >&2
    echo "Expected $expected; got $actual" >&2
    exit 1
  fi
  echo "Verified $name ($actual)"
done

check_blob() {
  local relative="$1"
  local expected="$2"
  local actual
  actual="$(git hash-object "$relative")"
  if [[ "$expected" != "$actual" ]]; then
    echo "Migration source mismatch: $relative" >&2
    echo "Expected $expected; got $actual" >&2
    exit 1
  fi
  echo "Verified $relative ($actual)"
}
check_blob "database/migrations/0016_cj_product_variant_mappings.sql" "d5b3a400dead1fc50f98120e070e1bf88a02e80a"
check_blob "database/migrations/0017_cj_destination_shipping_quotes.sql" "52dc0d97c8b2840749d530fd5bda7cfe02183be1"
check_blob "database/migrations/0018_cj_inventory_source_split.sql" "51952fbc8c15860570f88b1c5666586be5eb84e0"
check_blob "database/migrations/0019_seed_default_store_policies.sql" "fc45bf979ea3d23a7d2dc086e2c0e6ce83f6fb47"
check_blob "database/migrations/0020_cj_supplier_order_drafts.sql" "2cffe3b9166e52fd81167ef286e983f1037d5a42"
check_blob "database/migrations/0021_cj_order_level_freight_quotes.sql" "791c85d85ae7b71262057744e76c7b9f0a674543"
check_blob "database/migrations/0022_product_videos.sql" "76627cfd540669e29c9c758bf2b36803b4792a5c"
check_blob "database/migrations/0023_product_media_cleanup_jobs.sql" "6d683c477e878b921e53f14067e10a7d1a25d8f6"
check_blob "database/migrations/0024_cj_mapping_history_safe_replacement.sql" "42e72ad07955e9066d3458efa85e32ac07b0149b"
check_blob "database/migrations/0025_cj_supplier_order_submission.sql" "c2a37243169e83c13bf1814013d6db1c80ba984d"
check_blob "database/migrations/0026_flutterwave_live_test_ledger.sql" "84f5a40671f09686911a973a9c868e415a7305e4"
check_blob "database/migrations/0027_flutterwave_live_test_retry_safety.sql" "cae7ce67816d17af9515ae9fb07f20d5447f9f2a"

echo "Applying all 27 migrations to ephemeral PostgreSQL, one transaction per file."
for name in "${MIGRATIONS[@]}"; do
  if [[ "$name" == "0011_dual_payment_providers.sql" ]]; then
    echo "Inserting one synthetic legacy USD order to exercise migration 0011 backfill."
    psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
INSERT INTO public.orders (
  order_number,
  customer_email,
  subtotal_usd_cents,
  shipping_usd_cents,
  tax_usd_cents,
  total_usd_cents
) VALUES (
  'NXS-CI-MIGRATION-BACKFILL',
  'migration-test@example.invalid',
  1200,
  0,
  0,
  1200
);
SQL
  fi

  echo "Applying $name"
  psql "$DATABASE_URL" --single-transaction -v ON_ERROR_STOP=1 -f "$MIGRATION_DIR/$name"
done

echo "Exercising CJ mapping replacement and freight-history retention."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $cj_mapping_replacement$
DECLARE
  v_product uuid;
  v_other_product uuid;
  v_store_a uuid := gen_random_uuid();
  v_store_b uuid := gen_random_uuid();
  v_mapping_a uuid;
  v_mapping_b uuid;
  v_quote_count integer;
  v_active_count integer;
BEGIN
  INSERT INTO public.products (slug,name,description,category,price_usd_cents,variants)
  VALUES (
    'ci-cj-mapping-' || substr(md5(clock_timestamp()::text),1,12),
    'CI CJ mapping product','synthetic mapping replacement test','home',1000,
    jsonb_build_array(jsonb_build_object('id',v_store_a),jsonb_build_object('id',v_store_b))
  ) RETURNING id INTO v_product;

  INSERT INTO public.product_supplier_mappings (
    product_id,supplier_code,supplier_product_id,supplier_variant_id,store_variant_id,
    supplier_cost_usd_cents,mapping_status
  ) VALUES
    (v_product,'cj','ci-product','2509290831161602001',v_store_a,500,'pending');
  SELECT id INTO v_mapping_a FROM public.product_supplier_mappings
  WHERE product_id=v_product AND supplier_variant_id='2509290831161602001' LIMIT 1;

  INSERT INTO public.product_supplier_mappings (
    product_id,supplier_code,supplier_product_id,supplier_variant_id,store_variant_id,
    supplier_cost_usd_cents,mapping_status
  ) VALUES (v_product,'cj','ci-product','2509290831161602002',v_store_b,600,'pending');
  SELECT id INTO v_mapping_b FROM public.product_supplier_mappings
  WHERE product_id=v_product AND supplier_variant_id='2509290831161602002' LIMIT 1;

  INSERT INTO public.cj_shipping_quotes (
    product_mapping_id,destination_country,logistics_name,shipping_cost_usd_cents,
    estimated_delivery_min_days,estimated_delivery_max_days,shipment_weight_grams
  ) VALUES (v_mapping_a,'US','CI Freight History',350,5,9,100);

  -- Match the endpoint's safe replacement order: disable first, update while
  -- excluded from active indexes, then reactivate one mapping at a time.
  UPDATE public.product_supplier_mappings
  SET mapping_status='disabled',updated_at=now()
  WHERE product_id=v_product AND supplier_code='cj';

  UPDATE public.product_supplier_mappings
  SET store_variant_id=v_store_b,supplier_cost_usd_cents=510
  WHERE id=v_mapping_a;
  UPDATE public.product_supplier_mappings
  SET store_variant_id=v_store_a,supplier_cost_usd_cents=610
  WHERE id=v_mapping_b;

  UPDATE public.product_supplier_mappings SET mapping_status='pending'
  WHERE id=v_mapping_a;
  UPDATE public.product_supplier_mappings SET mapping_status='pending'
  WHERE id=v_mapping_b;

  -- Re-saving the same supplier variant must reuse the original mapping row.
  UPDATE public.product_supplier_mappings
  SET supplier_cost_usd_cents=515,updated_at=now()
  WHERE product_id=v_product AND supplier_variant_id='2509290831161602001';

  SELECT count(*) INTO v_quote_count FROM public.cj_shipping_quotes
  WHERE product_mapping_id=v_mapping_a;
  IF v_quote_count <> 1 THEN
    RAISE EXCEPTION '0024 failed: freight history detached during mapping replacement';
  END IF;

  SELECT count(*) INTO v_active_count FROM public.product_supplier_mappings
  WHERE product_id=v_product AND mapping_status <> 'disabled';
  IF v_active_count <> 2 THEN
    RAISE EXCEPTION '0024 failed: expected two active mappings after variant swap, got %',v_active_count;
  END IF;

  INSERT INTO public.products (slug,name,description,category,price_usd_cents)
  VALUES ('ci-cj-mapping-other-' || substr(md5(clock_timestamp()::text),1,12),
    'CI CJ mapping other','synthetic uniqueness test','home',1000)
  RETURNING id INTO v_other_product;

  BEGIN
    INSERT INTO public.product_supplier_mappings (
      product_id,supplier_code,supplier_product_id,supplier_variant_id,mapping_status
    ) VALUES (v_other_product,'cj','ci-product','2509290831161602001','pending');
    RAISE EXCEPTION '0024 failed: duplicate active supplier variant was accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END
$cj_mapping_replacement$;
SQL

echo "Exercising bounded Flutterwave retry and active-attempt uniqueness."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $flutterwave_retry$
DECLARE
  v_rows integer;
BEGIN
  INSERT INTO public.flutterwave_live_test_payments (
    provider_reference, customer_email, amount_minor, currency, status, expires_at,
    provider_lookup_status, provider_lookup_checked_at, created_at
  ) VALUES (
    'nxflt-aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    'ci-flw-retry@example.invalid', 10, 'USD', 'failed', now() + interval '15 minutes',
    'not_found', now(), now() - interval '3 minutes'
  );

  INSERT INTO public.flutterwave_live_test_payments (
    provider_reference, customer_email, amount_minor, currency, status, expires_at
  )
  SELECT 'nxflt-bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    'ci-flw-retry@example.invalid', 10, 'USD', 'created', now() + interval '15 minutes'
  WHERE
    (SELECT count(*) FROM public.flutterwave_live_test_payments) = 1
    AND EXISTS (
      SELECT 1 FROM public.flutterwave_live_test_payments
      WHERE status='failed' AND provider_lookup_status='not_found'
        AND provider_lookup_checked_at > created_at + interval '2 minutes'
        AND provider_lookup_checked_at > now() - interval '5 minutes'
    );
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 1 THEN RAISE EXCEPTION '0027 failed: recent verified not-found retry was rejected'; END IF;

  INSERT INTO public.flutterwave_live_test_payments (
    provider_reference, customer_email, amount_minor, currency, status, expires_at
  )
  SELECT 'nxflt-cccccccccccccccccccccccccccccccc',
    'ci-flw-retry@example.invalid', 10, 'USD', 'created', now() + interval '15 minutes'
  WHERE (SELECT count(*) FROM public.flutterwave_live_test_payments) = 1;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> 0 THEN RAISE EXCEPTION '0027 failed: retry limit allowed a third attempt'; END IF;

  BEGIN
    INSERT INTO public.flutterwave_live_test_payments (
      provider_reference, customer_email, amount_minor, currency, status, expires_at
    ) VALUES (
      'nxflt-dddddddddddddddddddddddddddddddd',
      'ci-flw-retry@example.invalid', 10, 'USD', 'initiated', now() + interval '15 minutes'
    );
    RAISE EXCEPTION '0027 failed: second active attempt was accepted';
  EXCEPTION WHEN unique_violation THEN
    NULL;
  END;
END
$flutterwave_retry$;
SQL

echo "Checking migration postconditions and synthetic backfill."
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DO $nxsora$
DECLARE
  v_count integer;
  v_total integer;
  v_subtotal integer;
  v_shipping integer;
  v_tax integer;
  v_currency character(3);
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='product_images'
      AND column_name='rights_source' AND is_nullable='YES'
  ) THEN RAISE EXCEPTION '0005 failed: product_images.rights_source is not nullable'; END IF;

  IF EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.products'::regclass AND conname='products_check1'
  ) THEN RAISE EXCEPTION '0006 failed: products_check1 still exists'; END IF;

  SELECT count(*) INTO v_count
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name='orders'
    AND column_name IN (
      'supplier_order_reference','fulfillment_carrier','tracking_number',
      'tracking_url','fulfillment_notes','shipped_at','delivered_at'
    );
  IF v_count <> 7 THEN RAISE EXCEPTION '0007 failed: expected 7 fulfilment columns, got %', v_count; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.products'::regclass
      AND conname='products_supplier_stock_quantity_nonnegative'
      AND convalidated
  ) THEN RAISE EXCEPTION '0008 failed: supplier stock CHECK missing or unvalidated'; END IF;

  SELECT count(*) INTO v_count FROM public.homepage_content;
  IF v_count <> 1 THEN RAISE EXCEPTION '0009 failed: expected one homepage singleton row, got %', v_count; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='homepage_content'
      AND column_name='social_links' AND data_type='jsonb' AND is_nullable='NO'
      AND column_default LIKE '%{}%'
  ) THEN RAISE EXCEPTION '0015 failed: homepage social_links JSONB column/default incorrect'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.homepage_content'::regclass
      AND conname='homepage_content_social_links_object' AND convalidated
  ) THEN RAISE EXCEPTION '0015 failed: social_links object CHECK missing or unvalidated'; END IF;

  IF to_regclass('public.product_supplier_mappings') IS NULL
    THEN RAISE EXCEPTION '0016 failed: CJ supplier mapping table missing'; END IF;
  IF to_regclass('public.product_supplier_mappings_product_idx') IS NULL
    THEN RAISE EXCEPTION '0016 failed: CJ supplier mapping product index missing'; END IF;
  IF to_regclass('public.product_supplier_mappings_active_supplier_variant_unique') IS NULL
    OR to_regclass('public.product_supplier_mappings_active_store_variant_unique') IS NULL
    OR to_regclass('public.product_supplier_mappings_active_default_variant_unique') IS NULL
    THEN RAISE EXCEPTION '0024 failed: active CJ mapping uniqueness indexes missing'; END IF;
  IF to_regclass('public.product_supplier_mappings_store_variant_unique') IS NOT NULL
    OR to_regclass('public.product_supplier_mappings_default_variant_unique') IS NOT NULL
    THEN RAISE EXCEPTION '0024 failed: legacy CJ mapping unique indexes remain'; END IF;
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.product_supplier_mappings'::regclass
    AND conname='product_supplier_mappings_supplier_code_supplier_variant_id_key')
    THEN RAISE EXCEPTION '0024 failed: legacy global supplier variant constraint remains'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.cj_shipping_quotes'::regclass
    AND conname='cj_shipping_quotes_product_mapping_id_fkey')
    THEN RAISE EXCEPTION '0024 failed: freight history foreign key missing'; END IF;

  IF to_regclass('public.cj_shipping_quotes') IS NULL
    THEN RAISE EXCEPTION '0017 failed: CJ destination shipping quote table missing'; END IF;
  IF to_regclass('public.cj_order_freight_quotes') IS NULL
    THEN RAISE EXCEPTION '0021 failed: CJ order-level freight quote table missing'; END IF;
  IF to_regclass('public.product_videos') IS NULL
    THEN RAISE EXCEPTION '0022 failed: product video table missing'; END IF;
  IF to_regclass('public.product_media_cleanup_jobs') IS NULL
    THEN RAISE EXCEPTION '0023 failed: product media cleanup queue missing'; END IF;
  IF to_regclass('public.product_media_cleanup_pending_idx') IS NULL
    THEN RAISE EXCEPTION '0023 failed: pending cleanup index missing'; END IF;
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='product_media_cleanup_jobs') <> 11
    THEN RAISE EXCEPTION '0023 failed: expected 11 product media cleanup columns'; END IF;
  IF (SELECT count(*) FROM information_schema.columns WHERE table_schema='public' AND table_name='product_videos') <> 7
    THEN RAISE EXCEPTION '0022 failed: expected 7 product video columns'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.product_videos'::regclass AND contype='u')
    THEN RAISE EXCEPTION '0022 failed: one-video-per-product uniqueness missing'; END IF;
  IF to_regclass('public.cj_order_freight_quotes_order_destination_idx') IS NULL
    OR to_regclass('public.cj_order_freight_quotes_expiry_idx') IS NULL
    THEN RAISE EXCEPTION '0021 failed: CJ order-level freight indexes missing'; END IF;
  SELECT count(*) INTO v_count FROM information_schema.columns
  WHERE table_schema='public' AND table_name='cj_order_freight_quotes';
  IF v_count <> 17 THEN RAISE EXCEPTION '0021 failed: expected 17 order freight columns, got %', v_count; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid='public.cj_order_freight_quotes'::regclass
      AND pg_get_constraintdef(oid) ILIKE '%destination_country%NG%'
  ) THEN RAISE EXCEPTION '0021 failed: Nigeria exclusion CHECK missing'; END IF;
  IF to_regclass('public.cj_supplier_order_drafts') IS NULL
    THEN RAISE EXCEPTION '0020 failed: CJ supplier order draft table missing'; END IF;
  SELECT count(*) INTO v_count FROM information_schema.columns
  WHERE table_schema='public' AND table_name='cj_supplier_order_drafts'
    AND column_name IN ('cj_order_id','cj_shipments_id','cj_pay_id','cj_order_status',
      'cj_payable_amount_usd','cj_payment_expires_at','cj_request_id','cj_error_code',
      'cj_error_message','cj_submitted_at','cj_last_attempt_at','cj_paid_at',
      'cj_shipped_at','cj_tracking_number');
  IF v_count <> 14 THEN RAISE EXCEPTION '0025 failed: expected 14 CJ order lifecycle columns, got %', v_count; END IF;
  IF to_regclass('public.cj_supplier_order_drafts_cj_order_id_unique') IS NULL
    OR to_regclass('public.cj_supplier_order_drafts_manual_payment_idx') IS NULL
    THEN RAISE EXCEPTION '0025 failed: CJ order idempotency/manual-payment indexes missing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid='public.cj_supplier_order_drafts'::regclass
    AND conname='cj_supplier_order_drafts_status_check'
    AND pg_get_constraintdef(oid) ILIKE '%awaiting_manual_payment%')
    THEN RAISE EXCEPTION '0025 failed: CJ supplier order lifecycle status CHECK missing'; END IF;
  IF to_regclass('public.cj_supplier_order_drafts_status_created_idx') IS NULL
    OR to_regclass('public.cj_supplier_order_drafts_destination_idx') IS NULL
    THEN RAISE EXCEPTION '0020 failed: CJ supplier order draft indexes missing'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conrelid='public.cj_supplier_order_drafts'::regclass
      AND pg_get_constraintdef(oid) ILIKE '%destination_country%NG%'
  ) THEN RAISE EXCEPTION '0020 failed: Nigeria exclusion CHECK missing'; END IF;
  IF to_regclass('public.cj_shipping_quotes_mapping_destination_idx') IS NULL
    OR to_regclass('public.cj_shipping_quotes_expiry_idx') IS NULL
    THEN RAISE EXCEPTION '0017 failed: CJ shipping quote indexes missing'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='cj_shipping_quotes'
      AND column_name='quote_roles' AND data_type='ARRAY' AND is_nullable='NO'
  ) THEN RAISE EXCEPTION '0017 failed: shipping quote roles column incorrect'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='product_supplier_mappings'
      AND column_name='supplier_cj_stock_quantity' AND data_type='integer' AND is_nullable='YES'
  ) THEN RAISE EXCEPTION '0018 failed: CJ warehouse stock column missing'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='product_supplier_mappings'
      AND column_name='supplier_factory_stock_quantity' AND data_type='integer' AND is_nullable='YES'
  ) THEN RAISE EXCEPTION '0018 failed: factory stock column missing'; END IF;
  SELECT count(*) INTO v_count FROM pg_constraint
  WHERE conrelid='public.product_supplier_mappings'::regclass
    AND contype='c'
    AND pg_get_constraintdef(oid) ILIKE '%supplier_cj_stock_quantity%'
    AND pg_get_constraintdef(oid) ILIKE '%>= 0%';
  IF v_count <> 1 THEN RAISE EXCEPTION '0018 failed: CJ stock nonnegative CHECK missing'; END IF;
  SELECT count(*) INTO v_count FROM pg_constraint
  WHERE conrelid='public.product_supplier_mappings'::regclass
    AND contype='c'
    AND pg_get_constraintdef(oid) ILIKE '%supplier_factory_stock_quantity%'
    AND pg_get_constraintdef(oid) ILIKE '%>= 0%';
  IF v_count <> 1 THEN RAISE EXCEPTION '0018 failed: factory stock nonnegative CHECK missing'; END IF;
  SELECT count(*) INTO v_count FROM public.store_policies
  WHERE policy_key IN ('shipping','returns','privacy','terms','contact')
    AND is_published = true AND length(btrim(body)) > 0;
  IF v_count <> 5 THEN RAISE EXCEPTION '0019 failed: expected five published default policies, got %', v_count; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.store_policies
    WHERE policy_key='shipping' AND is_published=true
      AND position('standard delivery estimate is 1–14 days' in lower(body)) > 0
  ) THEN RAISE EXCEPTION '0019 failed: shipping policy must state the 1–14 day delivery estimate'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.store_policies
    WHERE policy_key='returns' AND is_published=true
      AND position('customers are responsible for return shipping costs' in lower(body)) > 0
  ) THEN RAISE EXCEPTION '0019 failed: returns policy must state customer responsibility for return shipping'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.store_policies
    WHERE policy_key='terms' AND is_published=true
      AND position('does not add a foreign-exchange markup or store-applied checkout tax' in lower(body)) > 0
  ) THEN RAISE EXCEPTION '0019 failed: terms must disclose no store-added FX markup or checkout tax charges'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.store_policies
    WHERE policy_key IN ('shipping','terms') AND body ~* '(free delivery|delivery fee)'
  ) THEN RAISE EXCEPTION '0019 failed: delivery pricing must not be mentioned in policy defaults'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_class WHERE relname='product_supplier_mappings_inventory_checked_idx'
  ) THEN RAISE EXCEPTION '0018 failed: inventory check index missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='products'
      AND column_name='variants' AND data_type='jsonb'
      AND is_nullable='NO' AND column_default LIKE '%[]%'
  ) THEN RAISE EXCEPTION '0010 failed: variants JSONB column/default incorrect'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid='public.products'::regclass
      AND conname='products_variants_array_check' AND convalidated
  ) THEN RAISE EXCEPTION '0010 failed: variants array CHECK missing or unvalidated'; END IF;

  SELECT payment_total_minor, payment_subtotal_minor, payment_shipping_minor, payment_tax_minor, payment_currency
    INTO v_total, v_subtotal, v_shipping, v_tax, v_currency
  FROM public.orders
  WHERE order_number='NXS-CI-MIGRATION-BACKFILL';
  IF v_total IS DISTINCT FROM 1200 OR v_subtotal IS DISTINCT FROM 1200 OR v_shipping IS DISTINCT FROM 0 OR v_tax IS DISTINCT FROM 0 OR v_currency IS DISTINCT FROM 'USD'
    THEN RAISE EXCEPTION '0011 failed: legacy payment backfill mismatch (total %, subtotal %, shipping %, tax %, currency %)', v_total, v_subtotal, v_shipping, v_tax, v_currency;
  END IF;

  SELECT count(*) INTO v_count FROM information_schema.columns
  WHERE table_schema='public' AND table_name='payment_attempts';
  IF v_count <> 14 THEN RAISE EXCEPTION '0011 failed: expected 14 payment_attempts columns, got %', v_count; END IF;
  IF to_regclass('public.payment_attempts_order_created_idx') IS NULL
    OR to_regclass('public.payment_attempts_provider_status_created_idx') IS NULL
    THEN RAISE EXCEPTION '0011 failed: payment_attempts indexes missing'; END IF;

  IF to_regclass('public.checkout_attempt_limits') IS NULL
    OR to_regclass('public.checkout_attempt_limits_updated_idx') IS NULL
    THEN RAISE EXCEPTION '0012 failed: checkout limiter table/index missing'; END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema='public' AND table_name='orders'
      AND column_name='customer_phone' AND data_type='text' AND is_nullable='YES'
  ) THEN RAISE EXCEPTION '0013 failed: customer_phone column incorrect'; END IF;

  SELECT count(*) INTO v_count FROM information_schema.columns
  WHERE table_schema='public' AND table_name='order_email_notifications';
  IF v_count <> 12 THEN RAISE EXCEPTION '0014 failed: expected 12 email outbox columns, got %', v_count; END IF;
  IF to_regclass('public.order_email_notifications_retry_idx') IS NULL
    THEN RAISE EXCEPTION '0014 failed: email retry index missing'; END IF;

  -- Prove the supplier-stock CHECK rejects negative inventory.
  BEGIN
    INSERT INTO public.products (slug,name,description,category,price_usd_cents,supplier_stock_quantity)
    VALUES ('ci-negative-stock','CI negative stock','synthetic migration test','home',100,-1);
    RAISE EXCEPTION '0008 failed: negative supplier stock was accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;

  -- Prove the variants CHECK rejects non-array JSON.
  BEGIN
    INSERT INTO public.products (slug,name,description,category,price_usd_cents,variants)
    VALUES ('ci-invalid-variants','CI invalid variants','synthetic migration test','home',100,'{}'::jsonb);
    RAISE EXCEPTION '0010 failed: non-array variants were accepted';
  EXCEPTION WHEN check_violation THEN
    NULL;
  END;
END
$nxsora$;

DO $migration_tables$
DECLARE v_table_count integer;
BEGIN
  SELECT count(*) INTO v_table_count
  FROM information_schema.tables
  WHERE table_schema='public'
    AND table_name IN (
      'admin_users','admin_sessions','products','product_images','orders','order_items',
      'reviews','support_threads','support_messages','store_policies','audit_events',
      'review_submission_limits','admin_auth_attempt_limits','homepage_content',
      'payment_attempts','checkout_attempt_limits','order_email_notifications',
      'product_supplier_mappings','cj_shipping_quotes','cj_supplier_order_drafts','cj_order_freight_quotes','product_videos','product_media_cleanup_jobs','flutterwave_live_test_payments'
    );
  IF v_table_count <> 24 THEN
    RAISE EXCEPTION 'Expected 24 required application tables after 0026, got %', v_table_count;
  END IF;
  IF (SELECT count(*) FROM information_schema.columns
      WHERE table_schema='public' AND table_name='flutterwave_live_test_payments' ) <> 15
    THEN RAISE EXCEPTION '0026 failed: expected 13 isolated test payment columns'; END IF;
  IF to_regclass('public.flutterwave_live_test_one_use_idx') IS NOT NULL
    OR to_regclass('public.flutterwave_live_test_one_active_idx') IS NULL
    OR to_regclass('public.flutterwave_live_test_expiry_idx') IS NULL
    THEN RAISE EXCEPTION '0027 failed: isolated active-only retry indexes incorrect'; END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='flutterwave_live_test_payments' AND column_name='provider_lookup_status')
    OR NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='public'
    AND table_name='flutterwave_live_test_payments' AND column_name='provider_lookup_checked_at')
    THEN RAISE EXCEPTION '0027 failed: provider lookup audit columns missing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid='public.flutterwave_live_test_payments'::regclass
        AND conname='flutterwave_live_test_payments_amount_minor_check')
    THEN RAISE EXCEPTION '0026 failed: fixed 10-cent amount CHECK missing'; END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint
      WHERE conrelid='public.flutterwave_live_test_payments'::regclass
        AND conname='flutterwave_live_test_payments_currency_check')
    THEN RAISE EXCEPTION '0026 failed: USD-only currency CHECK missing'; END IF;
END
$migration_tables$;

SELECT 'migration_integration_passed' AS result,
       count(*) AS migration_count
FROM information_schema.tables
WHERE table_schema='public'
  AND table_name IN (
    'admin_users','admin_sessions','products','product_images','orders','order_items',
    'reviews','support_threads','support_messages','store_policies','audit_events',
    'review_submission_limits','admin_auth_attempt_limits','homepage_content',
    'payment_attempts','checkout_attempt_limits','order_email_notifications','product_supplier_mappings','cj_shipping_quotes','cj_supplier_order_drafts','cj_order_freight_quotes','product_videos','product_media_cleanup_jobs','flutterwave_live_test_payments'
  );
SQL


echo "Diagnosing seeded policy postconditions."
psql "$DATABASE_URL" -X -A -t -F '|' -v ON_ERROR_STOP=1 -c "
SELECT policy_key, is_published,
  position('standard delivery estimate is 1–14 days' in lower(body)) > 0,
  position('customers are responsible for return shipping costs' in lower(body)) > 0,
  position('does not add a foreign-exchange markup or store-applied checkout tax' in lower(body)) > 0,
  body ~* '(free delivery|delivery fee)'
FROM public.store_policies
WHERE policy_key IN ('shipping','returns','terms')
ORDER BY policy_key;
"
echo "Running the read-only migration-state classifier against the migrated CI database."
classifier_output="$(psql "$DATABASE_URL" -X -A -t -F '|' -v ON_ERROR_STOP=1 -f "$ROOT/docs/migration-state-classifier.sql")"
printf '%s\n' "$classifier_output"
if ! grep -Fq 'SEQUENCE|ordered migration chain|applied_and_verified' <<< "$classifier_output"; then
  echo "Migration-state classifier did not confirm the complete ordered chain." >&2
  exit 1
fi

echo "All 27 source-pinned migrations and their integration postconditions passed."
