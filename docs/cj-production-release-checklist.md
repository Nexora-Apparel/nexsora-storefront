# NEXSORA CJ supplier-order production release checklist

**Release rule from the owner:** when production deployment is approved, deploy only the exact completed and verified changes. Do not redesign, refactor, bundle unrelated fixes, alter products, change payment settings, change warehouse-origin mappings, modify unrelated environment variables, or edit production data as part of the release.

**Repository:** `Nexora-Apparel/nexsora-storefront`  
**Current implementation branch:** `fix/cj-order-post-idempotency`  
**Current PR:** #38 — https://github.com/Nexora-Apparel/nexsora-storefront/pull/38

## 1. Non-negotiable safety boundaries

- Never call a CJ supplier-payment endpoint or spend CJ wallet funds automatically.
- Customer payment must be independently verified and the NEXSORA order must be in paid state before supplier-order submission.
- CJ supplier orders must remain unpaid in CJ cart until the owner manually pays from their CJ account.
- Do not activate production order creation until all release gates below pass.
- Do not replay an ambiguous CJ create-order, add-to-cart, cart-confirmation, or payment-generation mutation. Reconcile the existing CJ state first.
- Do not clear `blocked`, `submitting`, or other ambiguous states merely to force a retry.
- Do not change the existing warehouse-origin mismatch; the owner explicitly instructed that it remain unchanged.
- Nigerian orders remain owner/manual fulfilment. Do not silently route them through CJ.
- Do not partially submit mixed carts. Current submission requires every line to have an exact verified CJ mapping; unsupported/mixed orders must remain owner-review/manual fulfilment until a separately tested partial-order design exists.
- Do not claim supplier factory stock is CJ-owned warehouse stock or a guaranteed dispatch quantity.
- No production database migration or data mutation is part of deployment unless a required migration is explicitly reviewed, rehearsed, and recorded before release.

## 2. Code and CI gates

Before merging or deploying:

- [ ] Re-fetch PR #38 metadata and confirm it is open, targets `main`, and its head SHA is the exact SHA being released.
- [ ] Review the complete PR diff, not only the summary.
- [ ] Confirm the dedicated CJ order client has automatic retries disabled for order mutations.
- [ ] Confirm first-time submissions insert as `pending_review` and acquire one conditional atomic claim before external mutations.
- [ ] Confirm stale `submitting`, `blocked`, and `cj_in_cart` states cannot be automatically reclaimed.
- [ ] Confirm a successful CJ create-order response persists the CJ order ID before proceeding to cart operations.
- [ ] Confirm add-to-cart success is verified by the exact CJ order ID in `data.addSuccessOrders`; when absent or the response is ambiguous, query the exact CJ order detail and proceed only if its status is `IN_CART`.
- [ ] Confirm a lost cart-confirmation response is recovered only when CJ order detail proves `UNPAID` and supplies the parent payment ID; otherwise the draft remains blocked.
- [ ] Confirm cart confirmation persists shipment ID and unpaid status.
- [ ] Confirm payment-generation stores CJ pay ID, payable amount and expiry only; it must not submit payment.
- [ ] Confirm payment webhooks return successfully even when CJ submission is blocked; verified customer payment must never be reversed or reported as failed because CJ is unavailable.
- [ ] Confirm no CJ payment endpoint or automatic wallet deduction exists in the submission path.
- [ ] Confirm exact mapped supplier variant IDs and quantities are used without substitution.
- [ ] Confirm fresh inventory and exact order-level freight quote checks happen before external order creation.
- [ ] Confirm order submission is gated by `NEXSORA_ORDER_CREATION_READY=true`.
- [ ] Run the complete Node.js test suite and PostgreSQL migration rehearsal.
- [ ] Require all GitHub Actions checks for the exact release SHA to pass.
- [ ] Resolve all code-review findings; do not merge with unexplained failures.

Previously observed CI evidence for the prior PR head: GitHub Actions run #1328 passed the syntax/test job and migration rehearsal. This is historical evidence only; a new head requires fresh checks.

## 3. Vercel deployment gates

There are two existing Vercel projects attached to this monolith:

- Storefront project: `nexsora-storefront`
- Store Manager project: `nexsora-store-manager`

- [ ] Confirm Vercel build-rate limit has cleared before attempting builds. GitHub Actions success does not mean Vercel has capacity.
- [ ] Build Preview deployments for both projects from the same exact candidate commit.
- [ ] Confirm both Preview deployments reach READY and identify their deployment IDs and commit SHA.
- [ ] Do not substitute a stale Preview deployment from an earlier commit.
- [ ] If either project cannot build, stop the release; do not merge/deploy around the failed check.
- [ ] Confirm production deployment will use the exact reviewed merge commit and no additional commits.
- [ ] Deploy only the already verified artifact/commit. Do not introduce unrelated changes during promotion.

## 4. Configuration checks (presence and validity, never expose secret values)

Check the correct Vercel project and environment. Secret values must remain redacted.

**Storefront server-side configuration**
- [ ] `CJ_API_KEY` exists in the Storefront project for the intended environment and authenticates successfully.
- [ ] `CJ_ORDER_API_KEY` exists in the Storefront project for the intended environment and is independently validated against the CJ order API. A variable record existing is not proof its value is valid.
- [ ] `CRON_SECRET` exists and matches the scheduled refresh worker's authorization configuration.
- [ ] `NEXSORA_ORDER_CREATION_READY` remains disabled in Production until all gates and the explicit activation procedure are complete.
- [ ] Payment provider secrets and webhook settings remain unchanged by this release.

**Store Manager**
- [ ] Existing admin login and CJ connection check still work.
- [ ] No separate service or repository is introduced.

Never paste credentials into source code, logs, PR comments, or chat.

## 5. Preview end-to-end verification

Use a controlled test order and a CJ-supported test/sandbox process if available. Do not create a real supplier purchase or spend CJ funds as part of testing.

- [ ] Verify Paystack and Flutterwave webhook signature handling remains intact.
- [ ] Verify a failed/unverified customer payment cannot trigger CJ submission.
- [ ] Verify a verified customer payment produces a paid NEXSORA order.
- [ ] Verify duplicate payment webhook delivery does not create a duplicate CJ supplier order.
- [ ] Verify exact product/variant mapping, quantities, address, destination, stock, supplier cost and freight are validated.
- [ ] Verify CJ order creation is performed at most once.
- [ ] Verify CJ cart addition and confirmation are performed at most once each.
- [ ] Verify CJ payable amount and expiry are recorded accurately.
- [ ] Verify the CJ order remains unpaid and visible for the owner to pay manually.
- [ ] Verify no CJ wallet debit/payment operation is invoked.
- [ ] Verify tracking can be recorded after the owner manually pays and CJ ships.
- [ ] Verify unsupported destinations, incomplete addresses, stale stock/quotes, unmapped variants, mixed carts, and Nigeria orders fail safely into owner review/manual fulfilment.
- [ ] Verify an ambiguous timeout is marked for reconciliation and cannot be automatically replayed.
- [ ] Verify Store Manager displays enough identifiers and status information for an owner to reconcile without exposing credentials.
- [ ] Verify the read-only `/api/admin/cj/order-reconciliation` endpoint authenticates admins, queries CJ by the stored CJ order ID or NEXSORA custom order number, checks order identity, and never mutates CJ or local state.
- [ ] Verify the Store Manager `Check CJ status (read-only)` control displays the returned state and does not expose recipient address details or credentials.

If CJ does not offer a safe sandbox for order mutations, do not use a real customer order or pay CJ to simulate production. Keep production ordering disabled and record the missing verification as a blocker.

## 6. Database and operational checks

- [ ] Confirm required migrations are already applied to the intended Neon production branch; inspect migration ledger rather than assuming.
- [ ] Confirm the Preview and Production schemas are compatible without copying unrelated Preview data into Production.
- [ ] Confirm the supplier-order draft schema contains the status and CJ identifier fields used by the code.
- [ ] Confirm audit events record supplier-order state transitions without credentials or customer payment secrets.
- [ ] Confirm no duplicate draft/order can be created for the same NEXSORA order.
- [ ] Confirm existing production product mappings and warehouse-origin fields are unchanged.
- [ ] Confirm Neon connection/network usage remains within the existing plan; avoid repeated broad scans.

## 7. Release sequence

1. Freeze the candidate commit SHA after all code and CI checks pass.
2. Verify both Preview projects are READY on that exact SHA.
3. Complete safe Preview verification and record evidence.
4. Re-check production environment configuration without changing unrelated settings.
5. Merge the reviewed PR only after the preceding gates pass.
6. Record the resulting merge commit SHA.
7. Deploy the exact merge commit to the existing Storefront and Store Manager production projects.
8. Verify both deployments are READY and resolve to the intended commit.
9. Run read-only production smoke checks: storefront availability, admin login, CJ connection, existing mappings, and order-draft listing.
10. Verify the scheduled CJ refresh through fresh audit evidence.
11. Keep `NEXSORA_ORDER_CREATION_READY` disabled until a separate controlled activation decision is recorded after all verification. Never enable it merely because deployment succeeded.
12. Monitor payment and CJ audit events. If any supplier mutation becomes ambiguous, stop retries and reconcile against CJ.

## 8. Rollback and incident handling

- Preserve the previous known-good production deployment IDs and commit SHA before promotion.
- If either production deployment is unhealthy, roll back to the previous known-good deployment; do not patch production ad hoc.
- If CJ reports a timeout or an unclear mutation result, stop further mutations for that order and reconcile using the persisted CJ order ID/request ID and CJ order lookup.
- If the CJ order ID was not persisted, search CJ by the stable NEXSORA order number/custom order number before deciding whether a new create request is safe.
- Never infer “not created” from a missing local ID or a network timeout.
- Do not delete supplier orders as a routine rollback mechanism.
- Preserve payment verification and customer order records during any rollback.

## 9. Current known blockers / facts to re-check

- Vercel Preview builds previously failed because both projects hit a Vercel build-rate limit. Re-check capacity before retrying.
- GitHub Actions was functioning; the latest previously inspected run #1328 passed. Re-check after every new commit.
- The Storefront `CJ_ORDER_API_KEY` variable record was visible in an earlier environment listing, but its value validity was not established.
- Production `NEXSORA_ORDER_CREATION_READY` was not confirmed enabled and must remain disabled.
- Read-only reconciliation endpoint and Store Manager status control are implemented on PR #38. The supplier submission path now verifies CJ `addSuccessOrders` and checks remote order status after ambiguous add-cart/cart-confirmation responses. Fresh CI and Preview verification are still required.
- No completed end-to-end Preview CJ supplier-order mutation test has been established in the available evidence.
- Warehouse-origin mismatches remain intentionally unchanged.
- No automatic CJ payment is permitted.

**Release status:** NOT READY FOR PRODUCTION until every required gate above has current evidence. This document is a checklist, not evidence that any deployment or test has occurred.


## Read-only CJ order reconciliation — 21 December 2026

- Added admin-authenticated GET route `/api/admin/cj/order-reconciliation?draftId=<uuid>`.
- The handler reads the local supplier-order draft, then calls CJ's documented `GET /shopping/order/getOrderDetail` endpoint using the saved CJ order ID or the NEXSORA order number as CJ's supported custom order ID.
- The response classifies `CREATED`, `IN_CART`, `UNPAID`, paid/processing, shipped, delivered, closed/cancelled, not-found-or-not-owned, identity mismatch and indeterminate outcomes.
- This is strictly read-only: it does not update the database, create an order, add/confirm a cart, generate payment, or pay CJ.
- An explicit CJ not-found response is reported separately from network/provider errors. Even an explicit not-found result does not itself authorize an automatic retry; an operator must review the original request history.
- CJ order identity is checked against the saved NEXSORA order number when returned by CJ.
- The route returns only bounded reconciliation metadata, not the customer's full shipping address or CJ credentials.
- The release remains blocked until CI passes and Store Manager UI integration plus safe Preview verification are complete.


## Production gate discrepancy discovered — 21 December 2026

A read-only Vercel environment audit found a configuration discrepancy that overrides the earlier assumption that production ordering was disabled:

- Storefront Production currently has `NEXSORA_ORDER_CREATION_READY=true`.
- The current Storefront Production deployment is `dpl_6k1hBBPKm8hcuiC1oD36T7n3DE2T`, READY on `main` commit `c4c5f3d4a51c887ed44e091d187a9f24e16668d2`.
- That deployed commit imports `submitPaidOrderToCJ` into the verified payment-event handler and invokes it after payment verification when the gate is true.
- A `CJ_ORDER_API_KEY` variable record exists for Storefront Production; its value has not been decrypted or validated.
- The Preview `NEXSORA_ORDER_CREATION_READY=true` record is scoped to branch `fix/paystack-live-key-staging-switch`; no `CJ_ORDER_API_KEY` Preview variable record was found in the read-only environment listing.
- A read-only aggregate query against the recorded Neon Production branch found no rows in `orders` or `cj_supplier_order_drafts` at audit time. This is limited to that branch and does not establish whether a separate runtime database is in use.

**Release consequence:** do not treat production CJ submission as disabled. The gate is currently open in the Vercel Production configuration. Under the owner’s instruction not to alter Production configuration during this release, no environment change was made. Before real customer orders are accepted with automatic CJ submission expected, the owner must resolve this discrepancy and the team must validate the production database binding and CJ order credential. Preview E2E cannot proceed until a valid Preview `CJ_ORDER_API_KEY` is configured through the approved secret-management process. Never copy or expose the Production secret.


## CJ Preview sandbox guard — 21 December 2026

- The create-order payload now explicitly sets `isSandbox=1` only when `CJ_ORDER_SANDBOX=true`.
- Preview order creation is blocked if the gate is enabled but sandbox mode is not explicitly enabled.
- Production rejects `CJ_ORDER_SANDBOX=true`; its normal order payload uses `isSandbox=0`.
- This guard allows a controlled CJ sandbox Preview test without real charges, logistics or fulfilment, as supported by CJ's API.
- Preview verification still requires a separately provisioned Preview `CJ_ORDER_API_KEY` and Preview-only `CJ_ORDER_SANDBOX=true`. Do not copy or expose the Production secret.
- No Vercel environment variables were changed as part of this code change.
