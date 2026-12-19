-- Align public policy copy with the owner's current store terms.
-- Preserve owner-managed wording; only correct the delivery estimate,
-- free-delivery statement, and support email where they are missing.
WITH normalized AS (
  SELECT id,
    CASE
      WHEN position('NEXSORA offers free delivery' in replace(body, '1–14 days', '1–7 days')) > 0
        THEN replace(body, '1–14 days', '1–7 days')
      ELSE $$NEXSORA offers free delivery. Customers will not be charged a separate delivery fee at checkout. Free delivery is available where the selected product can be shipped to the customer's destination. Product and destination restrictions may apply.$$ || E'\n\n' || replace(body, '1–14 days', '1–7 days')
    END AS normalized_body
  FROM public.store_policies
  WHERE policy_key = 'shipping'
)
UPDATE public.store_policies AS policy
SET body = CASE
    WHEN position('1–7 days' in normalized.normalized_body) > 0
      THEN normalized.normalized_body
    ELSE normalized.normalized_body || E'\n\nOur standard delivery estimate is 1–7 days for destinations and shipping methods where that window is available. Some international routes, remote destinations, customs inspections, and carrier delays may take longer. The destination-specific estimate shown before checkout takes precedence.'
  END,
  updated_at = now()
FROM normalized
WHERE policy.id = normalized.id;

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

UPDATE public.store_policies
SET body = body || E'\n\nNEXSORA does not add a separate foreign-exchange markup or store-applied checkout tax. Payment-provider or bank conversion charges, and taxes or duties imposed by authorities, may still apply where relevant and will be disclosed before checkout where required.',
    updated_at = now()
WHERE policy_key = 'terms'
  AND position('NEXSORA does not add a separate foreign-exchange markup or store-applied checkout tax' in body) = 0;
