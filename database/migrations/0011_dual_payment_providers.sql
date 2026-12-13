-- NEXSORA dual-provider payment foundation.
-- Additive migration: preserve existing USD catalogue/order snapshot columns.
-- Target: Neon Preview branch only; do not apply to Production.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_currency character(3) NOT NULL DEFAULT 'USD',
  ADD COLUMN IF NOT EXISTS payment_subtotal_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_shipping_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_tax_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS payment_total_minor integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS fx_rate numeric(20, 10),
  ADD COLUMN IF NOT EXISTS fx_source text,
  ADD COLUMN IF NOT EXISTS fx_quoted_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS fx_rounding_rule text;

UPDATE public.orders
SET payment_subtotal_minor = subtotal_usd_cents,
    payment_shipping_minor = shipping_usd_cents,
    payment_tax_minor = tax_usd_cents,
    payment_total_minor = total_usd_cents
WHERE payment_total_minor = 0
  AND total_usd_cents > 0;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_currency_check
    CHECK (payment_currency IN ('USD', 'NGN')),
  ADD CONSTRAINT orders_payment_subtotal_minor_check
    CHECK (payment_subtotal_minor >= 0),
  ADD CONSTRAINT orders_payment_shipping_minor_check
    CHECK (payment_shipping_minor >= 0),
  ADD CONSTRAINT orders_payment_tax_minor_check
    CHECK (payment_tax_minor >= 0),
  ADD CONSTRAINT orders_payment_total_minor_check
    CHECK (payment_total_minor >= 0),
  ADD CONSTRAINT orders_fx_snapshot_check
    CHECK (
      (fx_rate IS NULL AND fx_source IS NULL AND fx_quoted_at IS NULL AND fx_rounding_rule IS NULL)
      OR
      (fx_rate > 0 AND fx_source IS NOT NULL AND fx_quoted_at IS NOT NULL AND fx_rounding_rule IS NOT NULL)
    );

CREATE TABLE public.payment_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('paystack', 'flutterwave')),
  provider_reference text NOT NULL UNIQUE,
  provider_transaction_id text,
  amount_minor integer NOT NULL CHECK (amount_minor > 0),
  currency character(3) NOT NULL CHECK (currency IN ('USD', 'NGN')),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'initiated', 'successful', 'failed', 'cancelled', 'verification_failed', 'refunded', 'disputed')),
  idempotency_key text NOT NULL UNIQUE,
  checkout_url text,
  provider_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  verified_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX payment_attempts_order_created_idx
  ON public.payment_attempts (order_id, created_at DESC);

CREATE INDEX payment_attempts_provider_status_created_idx
  ON public.payment_attempts (provider, status, created_at DESC);
