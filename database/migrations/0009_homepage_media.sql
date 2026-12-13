-- Owner-managed homepage imagery. Public API exposes only published image URLs and alt text.
CREATE TABLE IF NOT EXISTS homepage_content (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  hero_image_url text,
  hero_image_alt text NOT NULL DEFAULT 'NEXSORA everyday essentials',
  home_collection_image_url text,
  home_collection_image_alt text NOT NULL DEFAULT 'Home essentials collection',
  lifestyle_collection_image_url text,
  lifestyle_collection_image_alt text NOT NULL DEFAULT 'Lifestyle finds collection',
  care_collection_image_url text,
  care_collection_image_alt text NOT NULL DEFAULT 'Personal care collection',
  updated_by uuid REFERENCES admin_users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO homepage_content (id) VALUES (true) ON CONFLICT (id) DO NOTHING;
