-- Optional owner-managed product demonstration video.
CREATE TABLE product_videos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL UNIQUE REFERENCES products(id) ON DELETE CASCADE,
  storage_key text NOT NULL UNIQUE,
  public_url text NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('video/mp4','video/webm')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX product_videos_product_idx ON product_videos(product_id);
