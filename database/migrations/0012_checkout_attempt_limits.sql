-- NEXSORA checkout abuse controls.
-- Additive migration. Apply to Neon Preview first; never apply to Production without release approval.

CREATE TABLE IF NOT EXISTS public.checkout_attempt_limits (
  key_hash character(64) PRIMARY KEY,
  window_started_at timestamp with time zone NOT NULL DEFAULT now(),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS checkout_attempt_limits_updated_idx
  ON public.checkout_attempt_limits (updated_at);
