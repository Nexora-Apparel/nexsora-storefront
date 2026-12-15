-- NEXSORA CJ destination-specific shipping quote history.
-- Additive only: does not change checkout totals, customer shipping charges, or supplier payment behaviour.
CREATE TABLE cj_shipping_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_mapping_id uuid NOT NULL REFERENCES product_supplier_mappings(id) ON DELETE CASCADE,
  origin_country char(2) NOT NULL DEFAULT 'CN',
  destination_country char(2) NOT NULL,
  logistics_name text NOT NULL,
  shipping_cost_usd_cents integer NOT NULL CHECK (shipping_cost_usd_cents >= 0),
  estimated_delivery_min_days integer NOT NULL CHECK (estimated_delivery_min_days >= 0),
  estimated_delivery_max_days integer NOT NULL CHECK (estimated_delivery_max_days >= estimated_delivery_min_days),
  shipment_weight_grams integer NOT NULL CHECK (shipment_weight_grams > 0),
  product_properties jsonb NOT NULL DEFAULT '[]'::jsonb,
  quote_roles text[] NOT NULL DEFAULT ARRAY[]::text[],
  quoted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (origin_country ~ '^[A-Z]{2}$'),
  CHECK (destination_country ~ '^[A-Z]{2}$')
);

CREATE INDEX cj_shipping_quotes_mapping_destination_idx
  ON cj_shipping_quotes(product_mapping_id, destination_country, quoted_at DESC);

CREATE INDEX cj_shipping_quotes_expiry_idx
  ON cj_shipping_quotes(expires_at)
  WHERE expires_at IS NOT NULL;
