-- Owner-controlled publication: remove redundant manual verification timestamp gate.
-- Keep existing verification columns and historical values for compatibility/audit.
ALTER TABLE products DROP CONSTRAINT IF EXISTS products_check1;
