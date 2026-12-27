-- Allow one bounded retry only after Flutterwave confirms the prior reference does not exist.
-- Preserve every attempt as an audit row; never delete a failed reference.
ALTER TABLE public.flutterwave_live_test_payments
  ADD COLUMN IF NOT EXISTS provider_lookup_status text,
  ADD COLUMN IF NOT EXISTS provider_lookup_checked_at timestamptz;

DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.flutterwave_live_test_payments'::regclass
      AND conname = 'flutterwave_live_test_provider_lookup_status_check'
  ) THEN
    ALTER TABLE public.flutterwave_live_test_payments
      ADD CONSTRAINT flutterwave_live_test_provider_lookup_status_check
      CHECK (
        (provider_lookup_status IS NULL AND provider_lookup_checked_at IS NULL)
        OR
        (provider_lookup_status IN ('not_found', 'found') AND provider_lookup_checked_at IS NOT NULL)
      );
  END IF;
END
$migration$;

-- Replace the global one-row-ever lock with one active attempt at a time.
-- Repository SQL separately caps the total at two and requires a fresh not-found lookup.
DROP INDEX IF EXISTS public.flutterwave_live_test_one_use_idx;
CREATE UNIQUE INDEX IF NOT EXISTS flutterwave_live_test_one_active_idx
  ON public.flutterwave_live_test_payments ((1))
  WHERE status IN ('created', 'initiated');
