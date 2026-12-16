-- CJ freight quotes calculated for the complete order parcel, not summed one-item estimates.
-- This table is private operational data and does not alter customer checkout/shipping charges.
CREATE TABLE cj_order_freight_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  origin_country char(2) NOT NULL,
  destination_country char(2) NOT NULL CHECK (destination_country ~ '^[A-Z]{2}$' AND destination_country <> 'NG'),
  logistics_name text NOT NULL,
  shipping_cost_usd_cents integer NOT NULL CHECK (shipping_cost_usd_cents >= 0),
  estimated_delivery_min_days integer NOT NULL CHECK (estimated_delivery_min_days >= 0),
  estimated_delivery_max_days integer NOT NULL CHECK (estimated_delivery_max_days >= estimated_delivery_min_days),
  shipment_weight_grams integer NOT NULL CHECK (shipment_weight_grams > 0),
  shipment_volume_cm3 numeric(14,3) NOT NULL CHECK (shipment_volume_cm3 > 0),
  supplier_goods_total_usd_cents integer NOT NULL CHECK (supplier_goods_total_usd_cents >= 0),
  product_properties jsonb NOT NULL CHECK (jsonb_typeof(product_properties) = 'array'),
  line_items jsonb NOT NULL CHECK (jsonb_typeof(line_items) = 'array'),
  quote_roles text[] NOT NULL DEFAULT ARRAY[]::text[],
  quoted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (origin_country ~ '^[A-Z]{2}$')
);

CREATE INDEX cj_order_freight_quotes_order_destination_idx
  ON cj_order_freight_quotes(order_id, destination_country, quoted_at DESC);

CREATE INDEX cj_order_freight_quotes_expiry_idx
  ON cj_order_freight_quotes(expires_at);
