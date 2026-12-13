-- NEXSORA optional product variants.
-- Variant prices and availability are authoritative catalogue data; carts store only variant IDs.
ALTER TABLE products
  ADD COLUMN variants jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD CONSTRAINT products_variants_array_check CHECK (jsonb_typeof(variants) = 'array');

ALTER TABLE order_items
  ADD COLUMN product_variant_id_snapshot text,
  ADD COLUMN variant_label_snapshot text,
  ADD COLUMN variant_sku_snapshot text;
