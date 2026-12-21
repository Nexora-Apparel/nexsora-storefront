-- Persist CJ supplier-order creation and manual-payment stages in Production.
ALTER TABLE public.cj_supplier_order_drafts
  ADD COLUMN IF NOT EXISTS cj_order_id text,
  ADD COLUMN IF NOT EXISTS cj_shipments_id text,
  ADD COLUMN IF NOT EXISTS cj_pay_id text,
  ADD COLUMN IF NOT EXISTS cj_order_status text,
  ADD COLUMN IF NOT EXISTS cj_payable_amount_usd numeric(12,2),
  ADD COLUMN IF NOT EXISTS cj_payment_expires_at timestamptz,
  ADD COLUMN IF NOT EXISTS cj_request_id text,
  ADD COLUMN IF NOT EXISTS cj_error_code text,
  ADD COLUMN IF NOT EXISTS cj_error_message text,
  ADD COLUMN IF NOT EXISTS cj_submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS cj_last_attempt_at timestamptz,
  ADD COLUMN IF NOT EXISTS cj_paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS cj_shipped_at timestamptz,
  ADD COLUMN IF NOT EXISTS cj_tracking_number text;
ALTER TABLE public.cj_supplier_order_drafts
  DROP CONSTRAINT IF EXISTS cj_supplier_order_drafts_status_check;
ALTER TABLE public.cj_supplier_order_drafts
  ADD CONSTRAINT cj_supplier_order_drafts_status_check
  CHECK (status = ANY (ARRAY['pending_review','submitting','cj_created','cj_in_cart','awaiting_manual_payment','blocked','cancelled','paid','shipped','delivered']));
CREATE UNIQUE INDEX IF NOT EXISTS cj_supplier_order_drafts_cj_order_id_unique
  ON public.cj_supplier_order_drafts(cj_order_id) WHERE cj_order_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS cj_supplier_order_drafts_manual_payment_idx
  ON public.cj_supplier_order_drafts(status,cj_payment_expires_at) WHERE status='awaiting_manual_payment';
