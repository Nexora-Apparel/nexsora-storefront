-- Permit retired CJ mappings to remain as immutable freight-history anchors.
-- Active mappings stay unique; disabled rows are retained and may share old supplier IDs.
ALTER TABLE product_supplier_mappings
  DROP CONSTRAINT IF EXISTS product_supplier_mappings_supplier_code_supplier_variant_id_key;

DROP INDEX IF EXISTS product_supplier_mappings_store_variant_unique;
DROP INDEX IF EXISTS product_supplier_mappings_default_variant_unique;

CREATE UNIQUE INDEX product_supplier_mappings_active_supplier_variant_unique
  ON product_supplier_mappings(supplier_code, supplier_variant_id)
  WHERE mapping_status <> 'disabled';

CREATE UNIQUE INDEX product_supplier_mappings_active_store_variant_unique
  ON product_supplier_mappings(product_id, supplier_code, store_variant_id)
  WHERE store_variant_id IS NOT NULL AND mapping_status <> 'disabled';

CREATE UNIQUE INDEX product_supplier_mappings_active_default_variant_unique
  ON product_supplier_mappings(product_id, supplier_code)
  WHERE store_variant_id IS NULL AND mapping_status <> 'disabled';
