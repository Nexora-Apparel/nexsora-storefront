-- Stable product identifiers required by DSers CSV mapping.
-- Product slug may change; DSers SKU must not change after supplier mapping.
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS dsers_sku text;

UPDATE products
SET dsers_sku = 'NXS-' || upper(substr(replace(id::text, '-', ''), 1, 12))
WHERE dsers_sku IS NULL OR btrim(dsers_sku) = '';

ALTER TABLE products
  ALTER COLUMN dsers_sku SET NOT NULL,
  ALTER COLUMN dsers_sku SET DEFAULT ('NXS-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12)));

CREATE UNIQUE INDEX IF NOT EXISTS products_dsers_sku_unique_idx ON products(dsers_sku);
