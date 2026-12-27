-- Isolated Flutterwave Live test ledger.
-- This ledger is deliberately detached from orders/payment_attempts so a test charge
-- can never mark a customer order paid or trigger order email/CJ fulfilment.
CREATE TABLE IF NOT EXISTS public.flutterwave_live_test_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_reference text NOT NULL UNIQUE,
  provider_transaction_id text UNIQUE,
  customer_email text NOT NULL,
  amount_minor integer NOT NULL DEFAULT 10 CHECK (amount_minor = 10),
  currency character(3) NOT NULL DEFAULT 'USD' CHECK (currency = 'USD'),
  status text NOT NULL DEFAULT 'created'
    CHECK (status IN ('created', 'initiated', 'successful', 'failed', 'expired')),
  checkout_url text,
  expires_at timestamptz NOT NULL,
  initiated_at timestamptz,
  verified_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at > created_at)
);

-- Only one test payment may be active at a time. Successful/failed/expired rows
-- remain as audit evidence and cannot be reused.
CREATE UNIQUE INDEX IF NOT EXISTS flutterwave_live_test_one_active_idx
  ON public.flutterwave_live_test_payments ((status))
  WHERE status IN ('created', 'initiated');

CREATE INDEX IF NOT EXISTS flutterwave_live_test_expiry_idx
  ON public.flutterwave_live_test_payments (expires_at)
  WHERE status IN ('created', 'initiated');
