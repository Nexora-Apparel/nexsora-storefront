-- Durable retry queue for public Vercel Blob objects detached from product media.
CREATE TABLE product_media_cleanup_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  storage_key text NOT NULL,
  public_url text NOT NULL UNIQUE,
  media_type text NOT NULL CHECK (media_type IN ('image','video')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','cancelled')),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);
CREATE INDEX product_media_cleanup_pending_idx
  ON product_media_cleanup_jobs(next_attempt_at,created_at)
  WHERE status='pending';
