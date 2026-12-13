-- Store-managed public social profile links for the NEXSORA footer.
-- Empty values are represented by absent keys; the public footer hides empty links.
ALTER TABLE public.homepage_content
  ADD COLUMN social_links jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.homepage_content
  ADD CONSTRAINT homepage_content_social_links_object
  CHECK (jsonb_typeof(social_links) = 'object');

COMMENT ON COLUMN public.homepage_content.social_links IS
  'Owner-managed public social profile URLs; validated by the admin handler before writes.';
