-- Separate CJ-managed warehouse inventory from factory inventory.
-- A positive factory quantity is not treated as dispatch-ready stock.
ALTER TABLE product_supplier_mappings
  ADD COLUMN supplier_cj_stock_quantity integer CHECK (supplier_cj_stock_quantity IS NULL OR supplier_cj_stock_quantity >= 0),
  ADD COLUMN supplier_factory_stock_quantity integer CHECK (supplier_factory_stock_quantity IS NULL OR supplier_factory_stock_quantity >= 0),
  ADD COLUMN supplier_inventory_country char(2),
  ADD COLUMN supplier_inventory_warehouse_name text,
  ADD COLUMN supplier_inventory_checked_at timestamptz;

CREATE INDEX product_supplier_mappings_inventory_checked_idx
  ON product_supplier_mappings(supplier_inventory_checked_at);
