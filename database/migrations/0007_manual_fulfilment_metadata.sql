-- Manual supplier fulfilment metadata. Payment verification remains independent.
ALTER TABLE orders ADD COLUMN IF NOT EXISTS supplier_order_reference text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fulfillment_carrier text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_number text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_url text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS fulfillment_notes text;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipped_at timestamptz;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivered_at timestamptz;
