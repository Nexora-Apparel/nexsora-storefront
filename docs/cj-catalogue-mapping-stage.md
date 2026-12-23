# NEXSORA CJ catalogue, mapping and refresh stage

This stage covers CJ account connectivity, catalogue search, exact supplier-variant mapping, per-mapping inventory refresh and destination freight quotes inside the existing NEXSORA Store Manager and storefront API.

## Verified production state — 21 December 2026

- The production CJ connection was verified from the Store Manager.
- Seven active CJ variant mappings are now marked `verified` in the production Neon database, including the two glass oil-dispenser mappings approved by the owner.
- Recent production audit events confirm inventory refreshes and shipping quote refreshes for all seven mappings.
- The automatic refresh worker is configured on a 30-minute schedule, with a batch limit of 25 and concurrency of two.
- The garment steamer currently has no usable quote for Germany or Italy. Those destinations must remain unavailable until CJ returns valid routes.
- The owner explicitly instructed that the existing warehouse-origin mismatches remain unchanged for now.

## Refresh resilience work in progress

The production audit recorded intermittent CJ API request failures in earlier refresh runs. A focused patch is being prepared on a separate branch to:
- Retry only transient network errors, HTTP 429 and HTTP 5xx responses, with a strict two-retry limit.
- Avoid retrying non-transient CJ/provider validation errors.
- Preserve safe HTTP status, CJ response code and request ID metadata in failed-refresh audit records.
- Add tests for transient recovery and non-transient rejection behavior.

This patch must pass repository CI before it is merged or deployed. Do not claim the retry patch is live until deployment verification succeeds.

## Operator workflow

1. Configure `CJ_API_KEY` as a server-only Vercel environment variable.
2. Sign in to the existing `/admin` Store Manager and use **Check CJ connection**.
3. Search the CJ catalogue using a destination country and maximum supplier price.
4. Inspect a result and choose **Prepare draft**. The product editor is populated with a private draft; retail price remains blank.
5. Review the description, supplier cost, variants, image rights and destination suitability. Upload an authorised image and descriptive alt text manually.
6. Save the product as a draft.
7. Reopen the saved product, load its CJ variants and map every NEXSORA variant to exactly one CJ variant.
8. Save the mapping. New mappings remain pending until explicitly approved by the owner.

## CJ order mutation retry safety — 21 December 2026

- Automatic transient retries remain available for ordinary CJ reads and catalogue/refresh requests.
- The separate CJ order client explicitly disables automatic retries for all order API calls. Order creation, cart submission/confirmation and payment-generation requests can create external state; replaying a POST after a timeout could duplicate a supplier order or cart.
- An ambiguous order mutation must be reconciled against CJ before an operator retries it. A timeout is not proof that CJ rejected the request.
- This guard does not enable production supplier ordering. The order-creation gate and CJ order credential remain separate prerequisites.

## Supplier-order submission hardening — 21 December 2026

- The exact order-level freight quote is checked again immediately before the first CJ order-creation mutation, with a 30-second minimum remaining validity window.
- A submission in the `blocked` state is no longer automatically eligible for another attempt. This is deliberate: a timeout or interrupted response may mean CJ accepted the prior mutation even when NEXSORA did not receive its identifier.
- Blocked submissions require operator reconciliation against CJ before a new attempt. Do not clear the blocked state or manually retry until the CJ order/cart state has been checked.
- Existing known CJ order, shipment and payment identifiers are retained on failure for reconciliation.
- These changes do not enable production order creation or supplier payment.

## Safety boundaries

- CJ credentials and access tokens remain server-side.
- Catalogue search and product detail are read-only.
- Retail price is never inferred from supplier price.
- Supplier inventory is kept separate from customer-facing store stock.
- Product images are not imported from CJ; image rights and upload remain owner-controlled.
- Exact one-to-one mapping is enforced, including duplicate CJ variant rejection.
- Supplier order creation, supplier payment, shipment submission, tracking sync and automatic fulfilment remain disabled.
- Existing manual fulfilment remains the operational fallback.
- Warehouse-origin configuration is intentionally left unchanged per owner instruction.

## Destination support

The refresh worker currently checks US, GB, DE, AU, CA, FR, IT, NL and BE. CJ may return no usable route for a particular mapping and destination; unavailable routes must not be represented as delivery promises.

## Required configuration

`CJ_API_KEY` is a server-only Vercel environment variable. Never put the key in browser JavaScript, repository files, customer-facing data or logs.

## Next engineering stage

1. Complete CI for the bounded retry and safe-diagnostics patch.
2. Merge and deploy only after CI passes.
3. Confirm the next scheduled refresh succeeds in production.
4. Review safe error metadata to distinguish CJ rate limiting, upstream server errors and provider validation failures.
5. Keep supplier ordering disabled until stock, landed cost, destination freight and the owner's spending policy are independently verified.

## Paid-order automation and ambiguous submission guard — 21 December 2026

- The verified-payment handler invokes CJ submission only after the payment reconciliation service confirms the customer payment, and only when `NEXSORA_ORDER_CREATION_READY=true`.
- The submission pipeline creates the CJ order, adds and confirms it in the CJ cart, then generates a CJ payable amount. It does not pay CJ.
- A stale `submitting` record is now treated as ambiguous and returned as `manual_review_required`; elapsed time alone is never permission to replay a CJ create/cart mutation.
- Production activation remains blocked until the dedicated `CJ_ORDER_API_KEY` and the explicit order-creation gate are safely configured, and CI plus both production deployments are verified.
- Before activation, confirm destination freight, exact approved variant mappings and stock for each order. Unsupported destinations or incomplete/unmapped order lines must remain blocked for owner fulfilment/review.

## First-time paid-order submission claim — 21 December 2026

- A newly created `cj_supplier_order_drafts` row begins in `pending_review`, with no attempt timestamp.
- The same invocation must win the conditional transition from `pending_review` to `submitting` before making the first CJ mutation. Concurrent invocations cannot both claim it.
- Existing `submitting` rows remain ambiguous and require reconciliation; they are never reclaimed based only on elapsed time.
- This fixes the first-run deadlock where inserting a row directly as `submitting` caused the same invocation to classify its own fresh row as ambiguous and exit before contacting CJ.
