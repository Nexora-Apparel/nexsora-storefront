-- Align the public policy copy with the owner's current store terms.
-- This migration is intentionally narrow: it preserves existing policy wording
-- and only corrects the delivery window, free-delivery statement, and contact email.
UPDATE public.store_policies
SET body = replace(body, '1–14 days', '1–7 days'),
    updated_at = now()
WHERE policy_key = 'shipping'
  AND position('1–14 days' in body) > 0;

UPDATE public.store_policies
SET body = CASE
    WHEN position('NEXSORA offers free delivery' in body) > 0 THEN body
    ELSE $$NEXSORA offers free delivery. Customers will not be charged a separate delivery fee at checkout. Free delivery is available where the selected product can be shipped to the customer's destination. Product and destination restrictions may apply.$$ || E'\n\n' || body
  END,
  body = CASE
    WHEN position('1–7 days' in body) > 0 THEN
      CASE
        WHEN position('NEXSORA offers free delivery' in body) > 0 THEN body
        ELSE $$NEXSORA offers free delivery. Customers will not be charged a separate delivery fee at checkout. Free delivery is available where the selected product can be shipped to the customer's destination. Product and destination restrictions may apply.$$ || E'\n\n' || body
      END
    ELSE body || E'\n\nOur standard delivery estimate is 1–7 days for destinations and shipping methods where that window is available. Some international routes, remote destinations, customs inspections, and carrier delays may take longer. The destination-specific estimate shown before checkout takes precedence.'
  END,
  updated_at = now()
WHERE policy_key = 'shipping';

UPDATE public.store_policies
SET body = CASE
    WHEN position('hello@shopnexsora.store' in body) > 0 THEN body
    WHEN position('customer-support email address' in lower(body)) > 0 THEN
      regexp_replace(body, 'customer-support email address', 'hello@shopnexsora.store', 'gi')
    ELSE body || E'\n\nEmail: hello@shopnexsora.store'
  END,
  updated_at = now()
WHERE policy_key = 'contact'
  AND position('hello@shopnexsora.store' in body) = 0;
