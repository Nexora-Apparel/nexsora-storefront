-- The owner no longer has to enter an image-rights source string for every upload.
-- Keep existing source values intact; allow new uploads to omit the optional metadata.
ALTER TABLE product_images ALTER COLUMN rights_source DROP NOT NULL;
