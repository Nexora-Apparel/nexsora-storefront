-- Durable, idempotent outbox for customer transactional order emails.
-- Apply only to the intended Preview database after schema review; never apply to Production implicitly.
CREATE TABLE IF NOT EXISTS public.order_email_notifications (
  event_key text PRIMARY KEY,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('order_confirmation', 'shipment_dispatched', 'delivery_confirmed')),
  recipient text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  provider_message_id text,
  last_error text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT order_email_notifications_order_event_unique UNIQUE (order_id, event_type)
);

CREATE INDEX IF NOT EXISTS order_email_notifications_retry_idx
  ON public.order_email_notifications (status, next_attempt_at)
  WHERE status IN ('pending', 'failed', 'sending');
