# CJ API Store Connection — Water Dispenser

## Scope
This adds the missing custom-website API flow for the existing NEXSORA API-type CJ shop. It registers the existing NEXSORA product and its two variants with CJ, creates exact variant links, and reads those links back before reporting success.

## Fixed, allowlisted identities
- CJ shop: `2612140147420645500` (NEXSORA)
- NEXSORA product: `b1447198-de19-4b90-ba66-c69735a9f899`
- CJ product: `1528953811447066624` / `CJJT1489057`
- White store variant `89cee13a-535d-4db1-821c-b88c720bec1a` ↔ CJ variant `1528953811564507136` / `CJJT148905701AZ`
- Dark Grey store variant `28642f55-b22c-4200-bfbf-bf467569819a` ↔ CJ variant `1528953811568701440` / `CJJT148905702BY`
- Default dispatch area: China (`1`); default method: `CJPacket SP Sensitive`.

## Flow
1. Owner-only endpoint reads the product, public image and exact pending mappings.
2. It registers the store product via `/store/product/saveProduct`.
3. It registers both store variants via `/store/product/saveVariantBatch`, using deterministic store SKUs.
4. It creates the exact CJ product connection.
5. It reads the connection list back and validates both exact pairs.
6. It separately checks that the old oil-sprayer product has no link to this CJ dispenser.
7. It records an audit event. Internal mapping status is not auto-approved.

## Safety
- Uses the existing server-only `CJ_API_KEY`; no secret is returned to the browser.
- Only the allowlisted dispenser product can be processed.
- Existing conflicting CJ connections cause a hard stop; the endpoint never overwrites or disconnects another mapping.
- No order is created, no supplier payment is made, and no product pricing or checkout configuration is changed.
- CJ's inventory-sync detail endpoint does not support API shops; this feature verifies product links only, not automatic inventory push.
