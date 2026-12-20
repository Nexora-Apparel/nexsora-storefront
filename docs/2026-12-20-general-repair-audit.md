# NEXSORA — General repair audit and remediation

Updated: 2026-12-20
Scope: Production database, Store Manager/CJ approval path, catalogue readiness, payments and deployment safety.
Working branch: `feat/nexsora-manager-host-runtime`
Release PR: #31

## Remediation completed in source

- Located the CJ mapping approval handler at `lib/handlers/admin/cj/mapping-approval.js`.
- The atomic approval/audit statement used interpolated PostgreSQL parameters in a CTE containing polymorphic `jsonb_build_object` arguments. The handler already explicitly cast the destination to text, but did not explicitly cast all interpolated UUID parameters.
- Added explicit UUID casts for `mappingId`, `productId`, and `admin.id`, and explicit text casts for the destination in the mapping lookup, freight lookup and atomic approval statement.
- Added regression assertions in `tests/cj-audit-atomicity.test.js` to require explicit parameter casts and reject duplicate casts.
- Source commits: `3520cdfac089931f4f1996404eb6bbdb5b543397`, `ae1c1972cba88c51ed839c1833928a9f49f28350`, `88e89adc3dcb7999ecd0f5a28db31cb649900b82`, `6203940f5b4f73e7e713daf9b04d22eac529193a`.
- This is a source-level remediation only. No successful CI run or deployed runtime verification has yet been returned for these new commits. Do not mark the 42P18 incident closed until CI and a safe Preview runtime test pass.

## Production database observations — read-only

- Production Neon project `purple-band-73189338`, branch `br-sparkling-scene-aw9rrrrt`, database `neondb`.
- No long-running queries or active locks were reported.
- The Motion-Sensor Cabinet Light mapping `ba24e53f-87df-45e0-b255-226ea744e984` remains `pending`; supplier variant SKU `CJJT195433947UF`.
- Its latest inventory snapshot reports 0 CJ-owned units and 5,576 factory units, China origin. The snapshot is time-stamped 2026-12-20T13:00:08.502Z. This is factory stock, not CJ-warehouse dispatch stock.
- No matching audit event was found for this mapping. No approval was performed.
- Production contains six published products. All six have null product-level image-rights verification timestamps; all joined product image rows also have null rights-verification timestamps.
- The published product catalogue has significant supplier readiness gaps: the oil dispenser has pending mappings and factory-only stock; the makeup brush cleaner and heatless curling set have no active mappings; the Motion-Sensor Cabinet Light mapping is pending; the water dispenser mappings are verified but inventory is factory-origin with zero CJ-owned US stock; the garment steamer has one verified US mapping and 917 CJ-owned US units, but its product-level shipping verification timestamp is null.
- Production order count: 0. Payment-attempt count: 0. CJ supplier-order-draft count: 0.
- No Production product, mapping, inventory, payment, order or audit data was changed.

## Release and runtime status

- PR #31 remains draft / NO-GO.
- The latest recorded successful CI run in the release notes was run `50539008649` for earlier commit `2f33e37206ba132293ef45ae15a046bc3917ef27`. The new remediation commits currently have no returned workflow-run records. A previous successful run does not validate these new commits.
- Vercel has rejected new Preview deployments for both projects due to `api-deployments-free-per-day`. No new Preview runtime can be claimed.
- The live Production Manager has a 404 for the new `/api/admin/cj/store-connection` route; it is not deployed from the current release branch.
- Checkout remains fail-closed. Do not enable it until supplier, image-rights, freight, margin, payment-provider and webhook gates pass.

## Remaining work

1. Obtain a fresh CI run for commit `6203940f5b4f73e7e713daf9b04d22eac529193a` and confirm the full Node suite, syntax/import checks and PostgreSQL migration rehearsal pass.
2. After Vercel quota allows Preview deployment, test the exact owner-only mapping approval request against a safe test mapping with fresh inventory and a current destination freight quote. Do not use the live Motion-Sensor mapping as a test until all eligibility data is present.
3. Reconcile the duplicated product-name records and confirm the intended published product record before any catalogue mutation.
4. Verify commercial-use rights for all published images or replace them with assets whose rights are documented.
5. Resolve mapping, dispatchable inventory, destination freight and contribution-margin gaps for every published product.
6. Verify Paystack NGN and Flutterwave USD account permissions, settlement destinations and webhook flows with checkout disabled.
7. Keep Production checkout disabled and do not create supplier orders until all launch gates pass.

## Safety boundary

No Production migrations, DML, mapping approvals, product publication changes, price changes, payment activation, domain/DNS changes, supplier orders or supplier payments were performed during this audit.


## 2026-12-20 — CJ dispatchable-stock guard correction

- Live CJ read-only inventory lookup for variant `2509290831161602000` confirms China warehouse `cjInventoryNum=0`, `factoryInventoryNum=5576`; no CJ-owned stock is available for dispatch.
- CJ OAuth connection is authorized. Product detail confirms the mapped supplier product is the Motion-Sensor Cabinet Light.
- Preview Neon copy of mapping `ba24e53f-87df-45e0-b255-226ea744e984` still has 0 CJ-owned units, 5,576 factory units, and inventory timestamp `2026-12-16T07:49:19.779Z`. Its saved US freight quotes expired `2026-12-17T07:49:32.836Z`.
- Identified a second approval-eligibility defect: source treated CJ-owned stock plus factory stock as dispatchable. Corrected both preflight and atomic write-time conditions to require `supplier_cj_stock_quantity > 0` only.
- Added regression test asserting factory inventory cannot satisfy approval stock eligibility.
- Commits: `120efd53ff5017721527c206fd66e670247180f1` (handler) and `422434f186d28be1b8954ecd94f7ded0e4f9c817` (test).
- This guard prevents incorrectly approving a factory-only mapping. It does not make this product eligible: fresh inventory and current destination freight are still required. No CJ order, mapping approval, Production data mutation, or supplier payment was performed.
- CI and Preview deployment for the latest head remain pending verification.


## 2026-12-20 — Owner policy correction: CJ factory inventory qualifies

- Owner explicitly clarified that stock shown by CJ as available in either a CJ-owned warehouse or CJ's factory counts as available for NEXSORA fulfilment.
- Supersedes the warehouse-only approval policy recorded above. Approval now accepts positive combined CJ warehouse and factory quantities; the atomic SQL rechecks the same combined quantity.
- Audit metadata records the reported source category (`cj_warehouse`, `factory`, or `cj_warehouse_and_factory`) and combined quantity. Factory stock is not relabelled as warehouse stock.
- Updated regression test to assert that either stock source qualifies.
- Commits: `8f9b66338557c701a26e2f9bb148c268010078a2` (handler), `93e1abe17d1e387558e698a979cd4b44692aafab` (test), `b11f0cbf0fec062ae2d95ea0486129fd46f74585` (ledger).
- Live CJ inventory distribution for the exact mapped variant `2509290831161602000` confirms 0 CJ warehouse units and 5,576 factory units. This qualifies under the owner's stock policy.
- A current CN-to-US logistics lookup for the product's battery/magnetic properties and 220g mapped variant returned eligible routes; CJPacket SP Sensitive quoted $7.37 and 7–13 days. This is a fresh lookup result, not yet persisted as the application's destination freight quote.
- The approval handler still requires inventory data no older than six hours and an unexpired quote saved in `cj_shipping_quotes`; those persisted records must be refreshed before approval.
- Added the feature branch to the workflow's push trigger. GitHub check run for commit `a06a6bd3a090022ee7ef8e0b19d0b337446882e0` is queued for syntax/test validation; PostgreSQL migration job was skipped by workflow conditions. No passing result is claimed yet.
- Vercel Preview deployment attempt for the updated branch was rejected by `api-deployments-free-per-day` with retry-after 86400 seconds. The earlier READY Preview predates this policy correction. No Production deployment or mutation was made.
- No supplier order, order draft or payment was created; checkout remains disabled.


## 2026-12-20 — Preview deployment and live CJ refresh follow-up

- Verified Store Manager Preview deployment `dpl_bsXb5iwsQ6tuSuE7NaJzuGeJQTgw` READY at commit `5098363a2178d8045eee119d6f5c9e7a7cc853b8`; build logs show successful completion. Preview `/admin/` returned HTTP 200.
- GitHub Actions source validation run `50659766441` completed successfully. Manager Vercel status is success; Storefront Vercel status remains failed due to the account build-rate limit.
- Re-queried exact CJ variant `2509290831161602000`: CJ warehouse 0, factory 5,576, total 5,576 (CN). Persisted the fresh inventory snapshot into Preview only.
- Re-queried freight for CN→US, 220g, BATTERY + HAVE_MAGNETISM. Persisted YunExpress Sensitive at USD 9.05 and 4–7 days as the selected recommended quote, expiring 24 hours after capture. Live CJPacket SP Sensitive was also available at USD 7.37 / 7–13 days.
- Preview read-only eligibility query passes all current preflight conditions, including supplier cost, fresh inventory and unexpired destination quote. Mapping remains pending because authenticated owner approval has not been run.
- No Production writes, supplier orders, supplier drafts, or payments. Checkout remains disabled.


## 2026-12-20 — Preview runtime and PostgreSQL migration CI verification

- Preview route smoke test: `/admin/` HTTP 200; unauthenticated `/api/admin/auth/session` HTTP 401; `/api/admin/auth/setup-status` HTTP 200 with initialized=true; approval route GET returns 405 with POST allowed.
- Preview `/api/products` returns six active records from the isolated Preview environment only. Preview checkout status remains fail-closed: enabled=false, orderCreationReady=false, checkoutReady=false, canSubmitOrder=false.
- Changed the migration CI push condition to include `feat/nexsora-manager-host-runtime`; this ensures branch pushes execute the PostgreSQL rehearsal instead of skipping it.
- GitHub Actions run `50665955905` on commit `e989485b1d28cd9f2e5c674d0e02c3db53e55fca`: syntax/test job passed; PostgreSQL 18 migration rehearsal for migrations 0001–0026 passed. Both job conclusions are success.
- Authenticated owner approval remains a manual authenticated-session gate. No mapping approval mutation performed.
- Storefront Vercel build-rate-limit failure remains unresolved. Production remains untouched; no supplier order/draft/payment; checkout disabled.
