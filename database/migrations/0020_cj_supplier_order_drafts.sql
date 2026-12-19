CREATE TABLE IF NOT EXISTS public.cj_supplier_order_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  order_number text NOT NULL,
  destination_country char(2) NOT NULL CHECK (destination_country ~ '^[A-Z]{2}$' AND destination_country <> 'NG'),
  status text NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review','cancelled')),
  draft_payload jsonb NOT NULL CHECK (jsonb_typeof(draft_payload) = 'object'),
  created_by_admin_id uuid NULL REFERENCES public.admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS cj_supplier_order_drafts_status_created_idx
  ON public.cj_supplier_order_drafts(status, created_at DESC);
CREATE INDEX IF NOT EXISTS cj_supplier_order_drafts_destination_idx
  ON public.cj_supplier_order_drafts(destination_country, created_at DESC);
