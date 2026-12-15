# NEXSORA CJdropshipping integration

## Current scope

The CJ integration is a server-side extension of the existing NEXSORA monolith. CJ credentials are server-only and the integration is restricted to the engineering Preview environment.

Admin endpoints:

- `GET /api/admin/database/identity` — read-only Neon branch and schema identity diagnostic for resolving Preview database mismatches.

- `GET /api/admin/cj/connection` — authenticated CJ account connection and balance read.
- `GET /api/admin/cj/catalog?q=...&countryCode=US&maxPrice=20` — authenticated catalogue search.
- `GET /api/admin/cj/product?pid=...&countryCode=US` — authenticated product and variant detail.
- `GET /api/admin/cj/mappings?productId=...` — read mappings for a NEXSORA product.
- `POST /api/admin/cj/mappings` — create a pending, exact variant mapping.
- `POST /api/admin/cj/inventory/refresh` — refresh stock for the exact mapped CJ variant, preferring its exact variant SKU and falling back to variant ID; stores CJ-managed and factory-managed stock separately.
- `GET /api/admin/cj/shipping-quotes?productId=...` — read saved destination quote estimates.
- `POST /api/admin/cj/shipping-quotes/refresh` — refresh destination quote estimates; does not create supplier orders or charge the CJ balance.

## Product workflow

1. Search CJ by keyword and destination country.
2. Load the selected product's detail and variants.
3. Prepare a NEXSORA product record as a private draft.
4. Owner supplies retail price and variant retail prices; these are never guessed from supplier cost.
5. Owner reviews product specifications, destination logistics, image rights and compliance.
6. Save the draft. No product is published by this flow.
7. Reopen the saved product and map every NEXSORA variant to exactly one CJ variant.
8. Mapping remains `pending` until supplier inventory and destination shipping are checked and verified.

A product without NEXSORA variants requires one default CJ variant mapping. A product with variants requires complete one-to-one mapping. Duplicate CJ variant IDs are rejected.

Inventory refresh queries CJ by the mapped variant SKU first and falls back to the mapped variant ID. Empty or failed responses never overwrite saved inventory. CJ-managed warehouse stock and factory stock are stored separately; factory stock alone is not dispatch-ready and never makes a mapping eligible for fulfilment. A successful refresh keeps the mapping `pending` for owner review.

## Database release gate

Migration `0016_cj_product_variant_mappings.sql` is additive. It creates `product_supplier_mappings` and indexes; it does not modify orders, checkout, customer pricing, or existing product publication status.

Do not apply it until the actual Preview database endpoint is positively matched to its Neon branch and the branch's existing migration state is classified. The migration is tested in ephemeral PostgreSQL by the GitHub Actions workflow; that is not evidence that a live Neon branch has been migrated.

## Fulfilment and payment safety

Not implemented or enabled by this stage:

- automatic CJ order creation from paid NEXSORA orders;
- automatic supplier payment or CJ balance deduction;
- automatic CJ shipment submission;
- customer-facing CJ tracking synchronization.

Do not use CJ `payType=2` or otherwise enable automatic supplier payment without a separate explicit authorization and a verified per-order cost/shipping/stock gate. Customer payments and supplier payments remain separate.

Customer notification emails must remain NEXSORA-owned and should be sent only after the corresponding payment, fulfilment or carrier-tracking event is verified.
