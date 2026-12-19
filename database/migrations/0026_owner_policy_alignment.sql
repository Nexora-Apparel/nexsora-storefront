-- Align public policy copy with the owner's current store terms.
-- Preserve existing owner wording; normalize delivery windows, approved return
-- postage, no-store-added-fees wording, and the support email.

WITH normalized AS (
  SELECT id,
    replace(
      replace(
        replace(
          replace(
            replace(
              body,
              $$Our standard delivery estimate is 1–7 days. Actual delivery may take longer depending on the destination, supplier processing, transport, customs inspections, carrier capacity, weather, public holidays or other circumstances outside NEXSORA's reasonable control. Any product- or destination-specific estimate shown before purchase takes precedence over this general estimate.$$,
              ''
            ),
            $$Our standard delivery estimate is 1–7 days. This is an estimate, not a guaranteed arrival date. Actual delivery may take longer depending on the destination, supplier processing, transport, customs inspections, carrier capacity, weather, public holidays or other circumstances outside NEXSORA's reasonable control.$$,
            ''
          ),
          $$Product and destination restrictions may apply.$$ || E'\\n\\n' || $$Product and destination restrictions may apply.$$,
          $$Product and destination restrictions may apply.$$
        ),
        'For factory-sourced inventory, the For factory-sourced inventory, the standard delivery estimate is 1–14 days',
        'For factory-sourced inventory, the standard delivery estimate is 1–14 days'
      ),
      'Our standard delivery estimate is 1–14 days',
      'For factory-sourced inventory, the standard delivery estimate is 1–14 days'
    ) AS base_body
  FROM public.store_policies
  WHERE policy_key = 'shipping'
),
free_delivery AS (
  SELECT id,
    CASE
      WHEN position('NEXSORA offers free delivery' in base_body) > 0 THEN base_body
      ELSE $$NEXSORA offers free delivery. Customers will not be charged a separate delivery fee at checkout. Free delivery is available where the selected product can be shipped to the customer's destination.$$ || E'\n\n' || base_body
    END AS body
  FROM normalized
),
cj_window AS (
  SELECT id,
    CASE
      WHEN position('cj-owned warehouse' in lower(body)) > 0 THEN body
      ELSE body || E'\n\nFor products fulfilled from a CJ-owned warehouse, the standard delivery estimate is 1–7 days where the selected destination and route support it.'
    END AS body
  FROM free_delivery
),
factory_window AS (
  SELECT id,
    CASE
      WHEN position('factory-sourced inventory' in lower(body)) > 0
        AND position('1–14 days' in body) > 0 THEN body
      ELSE body || E'\n\nFor factory-sourced inventory, the standard delivery estimate is 1–14 days. Some international routes, remote destinations, customs inspections, and carrier delays may take longer. The destination-specific estimate shown before checkout takes precedence.'
    END AS body
  FROM cj_window
)
UPDATE public.store_policies AS policy
SET body = factory_window.body,
    updated_at = now()
FROM factory_window
WHERE policy.id = factory_window.id;

WITH normalized AS (
  SELECT id,
    replace(
      regexp_replace(
        body,
        'customers are responsible for return shipping costs[^.]*\.',
        'NEXSORA covers reasonable return shipping costs for approved returns.',
        'gi'
      ),
      'For returns approved by NEXSORA, For approved returns, NEXSORA covers reasonable return shipping costs.',
      'For returns approved by NEXSORA, NEXSORA covers reasonable return shipping costs for approved returns.'
    ) AS body
  FROM public.store_policies
  WHERE policy_key = 'returns'
)
UPDATE public.store_policies AS policy
SET body =
  CASE
    WHEN position('nexsora covers reasonable return shipping costs' in lower(normalized.body)) > 0
      OR position('nexsora will cover reasonable return shipping costs' in lower(normalized.body)) > 0
      THEN normalized.body
    ELSE normalized.body || E'\n\nFor approved returns, NEXSORA covers reasonable return shipping costs.'
  END ||
  CASE
    WHEN position('contact us before sending' in lower(normalized.body)) > 0
      OR position('contact nexsora first' in lower(normalized.body)) > 0
      OR position('contact nexsora before sending' in lower(normalized.body)) > 0
      THEN ''
    ELSE E'\n\nCustomers must contact NEXSORA first before sending any item back.'
  END,
  updated_at = now()
FROM normalized
WHERE policy.id = normalized.id;

UPDATE public.store_policies
SET body = replace(
      body,
      E'\n\nNEXSORA does not add a separate foreign-exchange markup or store-applied checkout tax. Payment-provider or bank conversion charges, and taxes or duties imposed by authorities, may still apply where relevant and will be disclosed before checkout where required.',
      ''
    ),
    updated_at = now()
WHERE policy_key = 'terms'
  AND position('does not add a foreign-exchange markup or store-applied checkout tax' in lower(body)) > 0
  AND position('NEXSORA does not add a separate foreign-exchange markup or store-applied checkout tax' in body) > 0;

UPDATE public.store_policies
SET body = CASE
    WHEN position('does not add a foreign-exchange markup or store-applied checkout tax' in lower(body)) > 0
      OR position('does not add a separate foreign-exchange markup or store-applied checkout tax' in lower(body)) > 0
      THEN body
    ELSE body || E'\n\nNEXSORA does not add a separate foreign-exchange markup or store-applied checkout tax. Payment-provider or bank conversion charges, and taxes or duties imposed by authorities, may still apply where relevant and will be disclosed before checkout where required.'
  END,
  updated_at = now()
WHERE policy_key = 'terms';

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
