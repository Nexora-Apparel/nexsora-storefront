-- Store verified customer contact phone and retain the delivery country label.
-- Additive migration; apply only after reviewing against the target Preview schema.
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS customer_phone text;
