-- NEXSORA CJ supplier mapping foundation.
-- This migration is additive. It does not import products, place orders, or enable supplier payments.
CREATE TABLE product_supplier_mappings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  supplier_code text NOT NULL DEFAULT 'cj' CHECK (supplier_code = 'cj'),
  supplier_product_id text NOT NULL,
  supplier_product_sku text,
  supplier_variant_id text NOT NULL,
  supplier_variant_sku text,
  store_variant_id text,
  warehouse_country char(2),
  logistics_name text,
  supplier_cost_usd_cents integer CHECK (supplier_cost_usd_cents IS NULL OR supplier_cost_usd_cents >= 0),
  supplier_stock_quantity integer CHECK (supplier_stock_quantity IS NULL OR supplier_stock_quantity >= 0),
  supplier_stock_checked_at timestamptz,
  shipping_cost_usd_cents integer CHECK (shipping_cost_usd_cents IS NULL OR shipping_cost_usd_cents >= 0),
  estimated_delivery_min_days integer CHECK (estimated_delivery_min_days IS NULL OR estimated_delivery_min_days >= 0),
  estimated_delivery_max_days integer CHECK (estimated_delivery_max_days IS NULL OR estimated_delivery_max_days >= estimated_delivery_min_days),
  mapping_status text NOT NULL DEFAULT 'pending' CHECK (mapping_status IN ('pending','verified','disabled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (supplier_code, supplier_variant_id)
);

CREATE INDEX product_supplier_mappings_product_idx
  ON product_supplier_mappings(product_id, supplier_code);

CREATE UNIQUE INDEX product_supplier_mappings_store_variant_unique
  ON product_supplier_mappings(product_id, supplier_code, store_variant_id)
  WHERE store_variant_id IS NOT NULL;

CREATE UNIQUE INDEX product_supplier_mappings_default_variant_unique
  ON product_supplier_mappings(product_id, supplier_code)
  WHERE store_variant_id IS NULL;
