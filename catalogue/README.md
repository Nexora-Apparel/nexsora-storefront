# NEXSORA Product Intake

This folder is the sourcing and review ledger for candidate products. It is not served as a public storefront route.

## Workflow

1. Research a candidate against a named supplier and an actual product page.
2. Verify supplier identity, current unit cost, stock, shipping price, delivery estimate, destination coverage, returns process, and fulfilment method.
3. Record the source URLs and the UTC verification timestamp. A search snippet or marketplace listing alone is not proof of stock or delivery.
4. Confirm that product images are supplier-authorized, manufacturer-authorized, licensed, or owned. Record the evidence URL. Do not hotlink or publish images without usage rights.
5. Calculate a proposed USD retail price using landed cost, payment fees, expected refunds/returns, tax treatment, and target margin. Keep all monetary values in integer US cents. Do not treat supplier cost alone as landed cost.
6. Mark the record `needs-review` until every required field is evidenced. Only set `approved` after the product, image rights, destination shipping, and unit economics have been checked.
7. Copy only the approved customer-facing fields into `src/data/products.js`. Never copy supplier costs, supplier URLs, internal notes, or evidence fields into the public catalogue.
8. Keep a product inactive or out of stock until fulfilment can actually be honoured. No fabricated inventory, delivery promises, discounts, or product specifications.

## Files

- `intake.schema.json`: required evidence and sourcing fields for candidate products.
- `intake-template.json`: one-record starting template. Its example values are placeholders, not a real listing.
- `../src/data/product.schema.json`: public storefront product schema.

## Pricing rule

All costs and prices are stored in USD cents. A candidate's estimated landed cost is at minimum supplier unit cost plus destination-specific shipping. Add applicable fulfilment, payment, duty, tax, and expected return costs before setting a retail price. A margin estimate is not a guarantee of profit.

## Release safeguards

- No product is added to the live catalogue from an unverified marketplace snippet.
- Do not use supplier images until image-use permission is evidenced.
- Verify US and each intended EU destination separately; EU is not one uniform shipping/tax destination.
- Payment remains disabled until Paystack USD acceptance/settlement, shipping, tax, returns, and server-side transaction verification are ready.
- Never place credentials or customer data in this folder.
