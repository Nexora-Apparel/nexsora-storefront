# CJ water dispenser mapping correction — 2026-12-19

## Scope
Corrected two existing supplier mapping rows in the populated NEXSORA Preview Neon branch `br-odd-violet-awjrhy0d` (`purple-band-73189338`). The owner confirmed the CJ water dispenser had mistakenly been mapped to the oil sprayer and explicitly authorized correction.

## Corrected mappings
- CJ product `1528953811447066624` / SPU `CJJT1489057` now maps to NEXSORA product `b1447198-de19-4b90-ba66-c69735a9f899` (Portable USB Rechargeable Water Dispenser Pump).
- CJ White USB variant `1528953811564507136` / SKU `CJJT148905701AZ` maps to store variant `89cee13a-535d-4db1-821c-b88c720bec1a` (White).
- CJ Black USB variant `1528953811568701440` / SKU `CJJT148905702BY` maps to store variant `28642f55-b22c-4200-bfbf-bf467569819a` (Dark Grey).
- Existing mapping IDs were retained; no duplicate rows were created.
- The incorrect oil-sprayer association was removed by updating the two existing rows. The oil-sprayer product and its catalogue variants were not changed.

## Verification
A read-only join after the transaction confirmed both rows point to the water dispenser and the intended store variants. Both mapping rows remain `pending`; they were deliberately not activated because a CJ-side connection record has not yet been independently confirmed and fulfilment readiness has not been tested.

## Inventory evidence
- White factory stock: 35,080.
- Black factory stock: 34,008.
- CJ-owned stock: 0 for both variants.
- Inventory source: China factory / China Warehouse.
- Do not describe this as CJ warehouse stock.

## Remaining checks
1. Confirm CJ-side mapping/connection visibility for the NEXSORA shop.
2. Verify inventory sync against the corrected product/variant links.
3. Obtain a product-specific freight quote for the selected destination and exact variant.
4. Only then consider changing mapping status from `pending`.

No public storefront prices, checkout settings, customer delivery policy, supplier orders, or Production database records were changed by this correction.