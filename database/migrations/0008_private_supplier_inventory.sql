-- Private supplier inventory snapshot. Never expose this field through public catalogue APIs.
ALTER TABLE products ADD COLUMN IF NOT EXISTS supplier_stock_quantity integer;
ALTER TABLE products ADD COLUMN IF NOT EXISTS supplier_stock_checked_at timestamptz;
ALTER TABLE products ADD CONSTRAINT products_supplier_stock_quantity_nonnegative
  CHECK (supplier_stock_quantity IS NULL OR supplier_stock_quantity >= 0);
