# NEXSORA Storefront — Project Ledger

Updated: 2026-12-11
Repository: `Nexora-Apparel/nexsora-storefront`
Active branch: `integration/release-reconciliation`
Production domain: `https://shopnexsora.store`

## Stage: Customer support, live catalogue and monolithic API

### Monolith architecture (owner-requested)
- Consolidated all backend routes behind a single Vercel Serverless Function: `api/index.js`.
- Public URLs remain stable through `vercel.json` rewrites: `/api/products`, `/api/policies`, `/api/config`, `/api/checkout-status`, `/api/admin/auth/*`, `/api/admin/policies`, `/api/admin/products`, `/api/admin/products/:id`, and `/api/admin/products/image`.
- Route implementations now live outside Vercel function discovery in `lib/handlers/`; shared auth and product logic remains in `lib/admin-auth.js` and `lib/admin-products.js`.
- The router preserves query parameters, resolves product IDs for dynamic product routes, and maps legacy policies/checkout aliases to the shared handlers.
- API function discovery count is now **1** (`api/index.js`), down from 11. This is below the Vercel Hobby 12-function cap.
- No storefront UI redesign was made for this architecture change.

### Customer support
- Added the public customer FAQ at `/faq/`.
- Added support email `hello@shopnexsora.store` and WhatsApp support link to the public customer information page.
- Added FAQ, policy and email links to the homepage footer.
- Added the contact details as a private default in the admin Trust Centre editor.
- Contact email was supplied by the owner; mailbox delivery has not been independently verified.

### Product image storage and catalogue API
- Added authenticated image upload endpoint: `POST /api/admin/products/image`.
- Accepted image formats: JPEG, PNG and WebP; server-side file-signature validation; 3 MiB maximum.
- Requires owner authentication, same-origin writes, descriptive alt text, a recorded rights source and explicit image-rights verification.
- Stores public product media in Vercel Blob and writes image metadata to `product_images`.
- Added public read-only endpoint `GET /api/products`; it returns published products only when a product image exists.
- Connected shop, product detail and cart pages to the live catalogue endpoint.
- New products with images are created as drafts, image upload completes, and only then is the requested publication update attempted. Supplier, shipping and image-rights checks remain enforced.
- No products or reviews have been fabricated or seeded.

### Storage resource
- Vercel Blob store: `nexsora-product-images`
- Store ID: `store_8lPOWXnRB9IDHVSJ`
- Region: `iad1` (US East)
- Access: public (product images are customer-facing assets)
- Connected to Vercel project: `prj_8eGjTuUfOBQ91s7Czl5IaSOlTGq8`
- Vercel created `BLOB_READ_WRITE_TOKEN` for Preview, Production and Development. Secret value intentionally not recorded here.

### Serverless function-limit correction
- Initial split API exceeded the Vercel Hobby plan cap of 12 functions.
- Replaced the split endpoint layout with a single monolithic dispatcher and moved handlers to `lib/handlers/`.
- Verified only one file remains under `api/`: `api/index.js`.

### Monolith implementation commits
- `b146c5de608e3f893779a5a989a8c8477d342b17` through `967c5513869b18d017da7cbca83578790c4f3f70` — relocate admin/auth, policies and product handlers under `lib/handlers/`.
- `080124d53625ab8d98a339171e6cbbeefba8185d` and `587688fa3de9c474a2cb755f8efad5050a7edded` — relocate public catalogue and config handlers.
- `1846b6abb1a0e60a304c0a281c9d5b96d6f2c104` — add monolithic API router.
- `2b370f7b9b0c5fb493424ebb14239e7e8c9ebcb0` — rewrite all API paths through the monolith.
- `87da4b1b8e8f190f40f37017bd7c71244a58a46f` through `b50d3c993020089717380ddff969033a2eb7b6f9` — remove the 11 split API functions.
- `20a4de20ee3be31c63c799d57eb10691bb99da49` — preserve policies and checkout-status alias routing.

### Validation automation
- Added `.github/workflows/validate-storefront.yml` to run Node syntax checks over serverless API files, browser modules and the admin script.
- GitHub Actions validation run `48224434716` completed successfully: Node syntax checks passed for all API handler files, browser modules and `admin/admin.js`.
- Vercel commit status on the validation-workflow commit reports `failure` with target `upgradeToPro=build-rate-limit`; deployment is currently rate-limited.

### Additional commits
- `fcb2555e17c828382ed62c0ccac6b982419ad8d8` — shared config and checkout-status handler
- `528767c5350968823e692f13f16d9d65df52ec33` — shared public products and policy handler
- `bbf5b2ac77950495c118948bf1657f59bfb4a0e5` — legacy API path rewrites
- `0e55542ef2c3c12b52267a4450030735a08ec0db` — remove duplicate checkout-status function
- `4d3eaa8049b6c0711a650255917e7014089b1288` — remove duplicate public policies function
- `67e26daf7888e9295d954834413d366fb7b9667a` — remove unused database health function
- `a753f09a590a0ccb29cf0530f35a8ed517fae5a6` — distinguish empty catalogue from API outage
- `a604d99035ddc8751d5b78ce98054c2b5aba1233` — show catalogue API failures accurately
- `fa279c37b87d6e8dcf6fe746212cb242c48a7314` — preserve saved cart during catalogue outage
- `96682cb931a921191be910f5deecdd6a403bcd18` — prevent pre-order items being added to bag
- `74411a62a9bdd1efce7ad86738dc85339b009048` — update admin connection status copy
- `e535592792796c13566530fbc66f1be900492548` — update project ledger with storage and function-limit correction
- `3c9f1ab12464e5963f7792018d5c5129b10bf20c` — record database query verification
- `1378f4e66b274aea06c82dd9ff3a85941b6ab34c` — add source syntax validation workflow

### Relevant commits
- `39721d85fb58bd16f3ec9718a0f827abab32feb3` — homepage support links
- `afd92cca0b355ae64c9a8d571b496bbcdbd5c82d` — public contact section
- `9ec2d8425a4c6a998d8881963fd877e3673a737c` — FAQ page
- `4366afccdc0bf9872d6b5fcaae2552341eeabf2a` — admin contact defaults
- `cd2eb2e8d1a9b60dfaa8c3cf25fadf6e308687a5` — authenticated image upload API
- `08fac20174ba41176c1502279d416778bedeac4d` — current Blob SDK dependency
- `16b4d6446db9791679cd840537bf12c271acda2b` — Blob OIDC/token support
- `186d194b34511e08fd4724954a7049036a2ae248` — admin image upload controls
- `49ae5f27898f1d4a47a55979e0fc859db37bb97f` — image upload panel styles
- `c9426876c755a8e60144a018d5628fe97edbcd88` — explicit image-rights verification
- `f415908a060dd1d9648042460ac785426b6352b4` — upload-before-publication admin flow
- `d242cc4b2b64a476848d747f0a9c0b46f0e271d0` — public catalogue API
- `cd3b5f3b2428901e9386e4349dce4dda430886f0` — catalogue data loader
- `267a9528b46da22ac02399a15dfadb8542b612bf` — shop page live catalogue
- `ed8c8754487531847f92a7a5b8491acf96408416` — product detail live catalogue
- `03951464c7e3ca6eb57184dacefe9c768248f279` — cart live catalogue
- Latest admin status copy update is recorded in branch history after these changes.

## Verification status

- Neon main branch confirms `products`, `product_images`, `store_policies`, `admin_users` and related store tables exist.
- Executed the public product-listing SQL against Neon successfully (0 published products currently exist).
- Executed the published-policy SQL against Neon successfully (0 policies currently published).
- Vercel Blob store status returned `available`; environment token variable was created for Preview, Production and Development.
- Source commits are present on the development branch.
- Vercel Blob store is connected to the project and has its token configured for all three environments.
- Current API function count is 1, below the Hobby-plan limit of 12.
- Runtime verification is **pending**. The earlier build exceeded the serverless-function limit; the current branch now contains one API function. A deployment of the monolith has not yet been confirmed. Vercel also previously enforced the `api-deployments-free-per-day` / build-rate limit. No live success is claimed.
- No checkout or payment activation is included. Paystack USD settlement and fulfilment readiness remain separate launch gates.

Current development branch HEAD before this ledger update: `ea31f2f5e643aae80e319036ff438e95cd583866`.

## Next stage
1. Deploy the development branch when Vercel deployment quota permits, then validate all legacy API routes through the monolith.
2. Test owner login, create draft, upload a real permitted image, save and publish only after all checks.
3. Verify `/api/products`, `/shop/`, `/product/`, and `/cart/` in the deployed preview.
4. Implement review moderation and customer inbox after catalogue upload passes.


## Stage: Reviews & ratings manager — implementation in progress

Updated: 2026-12-09

- Added `lib/handlers/admin/reviews.js` for owner-authenticated review listing, filtering by moderation status/rating/search, status changes (pending/published/rejected/flagged), and public owner replies.
- Added monolith route `/api/admin/reviews` in `api/index.js`; no additional Vercel function was created.
- Replaced the admin Reviews & Ratings placeholder with a moderation workspace: customer/product search, rating/status filters, review text, verified-purchase indicator, moderation control and owner reply editor.
- Added review workspace styling and updated the admin status banner.
- Moderation changes are recorded in `audit_events`.
- Public review intake is **not implemented yet**. Existing review records can be moderated; no customer-facing submission route/form is available yet.
- No reviews, ratings or verified-purchase claims have been seeded or fabricated.
- Runtime validation is pending because the current monolith deployment remains blocked by Vercel build/deployment limits.
- GitHub Actions push run lookup for latest commit `40de2b82a9f9455223429d441c06cc11cb936726` returned no run; CI result is therefore not claimed.

### Review manager commits
- `388920220c1bf690bcc21e7f40f806c5f14fe1c5` — add review moderation API handler.
- `ea28fa32d3d52b0f996e39eec761ea457c4b558f` — route review manager through monolith.
- `5d6eb105d079560385e8c3996d0f259c8ccfc60d` — add admin review workspace markup.
- `11b9a139a64fd54ee4126fc6b5fef10f2eda6cc8` — connect moderation UI and owner replies.
- `c0765fdfdf8a31bb927c82b54f6fdafcb0e620ef` — add review manager styling.
- `40de2b82a9f9455223429d441c06cc11cb936726` — clarify review intake vs moderation status.

### Next
1. Add safe public review submission intake; all new submissions must remain pending.
2. Add public display of published reviews and server-calculated rating aggregates.
3. Add order/email matching before applying verified-purchase status.
4. Add centralized abuse/rate controls before enabling public submissions.
5. Validate CI, deploy preview and runtime-test the complete review workflow.


## Stage: Public Reviews & Ratings — implemented and preview deployed

Updated: 2026-12-09

### Customer-facing review system
- Added public monolith route `GET/POST /api/reviews` in `lib/handlers/reviews.js`.
- GET returns only owner-published reviews for a published product, with server-calculated average rating and review count.
- POST validates product UUID, name, email, rating (1–5), and review length (20–2,000 chars); same-origin writes only; honeypot field; duplicate email/product submissions blocked for 90 days.
- Every new review is inserted as `pending` and `unverified`. No customer submission can publish itself.
- Rate limiting is database-backed: maximum 3 attempts per normalized email and 10 per source IP per rolling hour. Only SHA-256 pseudonym keys are stored in the limiter table; raw IP is not stored there.
- Public product detail pages now render published review cards, calculated stars/average/count, owner replies, and a customer submission form.
- Customer-facing copy states that email is not displayed publicly and verified-purchase status requires a separate verification check.
- Purchase verification is deliberately not auto-assigned from an email/order match; email ownership verification is not yet implemented.

### Database
- Added `database/migrations/0002_review_intake_rate_limits.sql`.
- Prepared and tested migration on temporary Neon branch `br-withered-darkness-awqx0eqp`; table existence confirmed.
- Applied migration to Neon main branch `br-sparkling-scene-aw9rrrrt`; Neon confirmed `review_submission_limits` exists alongside `reviews`, `products`, `orders`, and `order_items`.
- Migration ID: `92aba297-355e-48ee-91e2-e1e4a6d49d32`; temporary branch deleted after successful application.

### Admin workspace
- Review manager lists customer submissions and supports search, rating/status filters, moderation states (pending/published/rejected/flagged), owner replies, and audit logging.
- Updated admin status copy to reflect that public intake and moderation are implemented.

### Validation and deployment
- Expanded `.github/workflows/validate-storefront.yml` to syntax-check every JavaScript file in both `api/` and `lib/`, plus browser modules and admin JavaScript.
- GitHub Actions run `48273790911` for commit `018751e37d43e8a09972fda9fb3d321bb6307241` completed successfully.
- Vercel preview deployment `dpl_HH58NSbNWJdTGebe3FiGLS6ULeii` is READY for commit `018751e37d43e8a09972fda9fb3d321bb6307241`.
- Preview URL: `[historical Preview URL omitted]`.
- Build logs report `Build Completed` and `Deployment completed`.
- Production domain was not changed. Runtime HTTP/browser smoke tests could not be completed from this session because the preview host was not accessible to the web inspection client; READY confirms build/deployment, not end-to-end runtime behavior.

### Key commits
- `45ee560e21b3687714d789c913082f747d580b5b` — add review rate-limit migration.
- `d46b0c9dde8465c6fb4d6ed0a8edff74eafdc1fd` — add public review intake/listing handler.
- `4c4448cd2b42ff1732b3a93593ef411ad50801c8` — route public reviews through monolith.
- `a96587394f3fb5bcfe492fb252ff79dd1090f067` — add product page reviews section and form.
- `9b249c119c01b0990292e17fa50f92e043582fb5` — connect product page review rendering/submission.
- `bd3d65c250622e7718e2d267a705ce1b3c3fff34` — style public review section.
- `0a67555f71986aeea05f67824133d965d00b07fc` — validate product before consuming review rate limit.
- `018751e37d43e8a09972fda9fb3d321bb6307241` — enforce separate email/IP limits; current successful preview deployment.
- `6913d390f18c5eeb862a12f28d4039d6eb242752` — expand CI to validate all monolith handler modules.

### Remaining release gates
1. Runtime-test public review GET/POST, admin moderation/replies, product CRUD, image upload, policies and authentication on the preview deployment.
2. Fix the known admin setup transaction atomicity issue and add login/setup rate limiting.
3. Complete centralized rate limiting for other public write endpoints before they are enabled.
4. Verify product suppliers, stock, shipping, image rights and publish real catalogue items.
5. Publish accurate store policies and verify contact mailbox delivery.
6. Verify Paystack USD acceptance/settlement and end-to-end payment handling before enabling checkout.
7. Promote to production only after these release gates pass.



## Stage: Pre-production hardening — admin authentication

Updated: 2026-12-09

- Fixed owner setup partial-commit risk: admin user, session row and audit event are now created in one PostgreSQL statement. If session or audit insertion fails, the owner insert rolls back with it. A transaction-scoped advisory lock serializes simultaneous first-owner setup attempts.
- Added shared `lib/admin-rate-limit.js` with atomic fixed-window counters and SHA-256 pseudonym keys. Raw email and IP values are not stored in the limiter table.
- Login limits: 8 attempts per normalized email per 15 minutes and 30 attempts per client IP per 15 minutes. Both dimensions are enforced before password verification.
- Owner setup limit: 5 attempts per client IP per hour.
- Added `database/migrations/0003_admin_auth_rate_limits.sql`.
- Applied the migration to Neon main branch `br-sparkling-scene-aw9rrrrt`; verified all four expected columns on `admin_auth_attempt_limits`.
- Preserved the one-function monolith: `api/index.js` remains the only file in `api/`.
- GitHub Actions validation run `48275002936` (run #55) passed for commit `9b2b1c50b493cb1bbf3711cfb27a194754bce1d3`.
- No live login/setup request was sent as part of validation; end-to-end auth runtime testing remains pending.
- The setup route still requires the one-time `NEXSORA_ADMIN_SETUP_TOKEN`; the owner account already exists and that token was previously removed. Do not recreate it for ordinary use.

### Commits
- `aa97e07c64ea48f772c0ff1c125d43db868d1788` — add atomic auth rate-limit helper.
- `4c0b8f574b3746585f4cabd70bda532d376fd531` — rate limit login by email and IP.
- `325220811e11e8f2039a9e9cfe4b32dace57d500` — atomic and rate-limited owner setup.
- `fd5d524a6e2d3b8ac19d446a9ce426be9e5dd0b1` — correct setup module paths.
- `cb651a763a65947f262e1c6c0bfda4b1d38db8bf` — add auth rate-limit migration.
- `9b2b1c50b493cb1bbf3711cfb27a194754bce1d3` — use typed PostgreSQL interval arithmetic.

### Next
1. Confirm Vercel Preview deployment for the hardened commit.
2. Run runtime smoke tests against Preview without creating fake customer data.
3. Continue the remaining API/security review, then catalogue, policy and payment readiness gates.


## Stage: Preview runtime defect — monolith startup

Updated: 2026-12-09

- First live HTTP smoke test against Preview deployment `dpl_5r8KQYMePnxcj24ZBFpVrRBQwaTc` returned homepage HTTP 200 but HTTP 500 / `FUNCTION_INVOCATION_FAILED` for `/api/products`, `/api/policies`, and `/api/reviews`.
- Vercel runtime error aggregation identified the API process exiting with code 1 on `/api/index`.
- Root cause found by tracing top-level monolith imports: `lib/handlers/admin/reviews.js` referenced `../../../admin-products`, which resolved outside `lib/`; the correct path is `../../admin-products`. Since the monolith imports all handlers at startup, the bad path crashed every API route.
- Corrected in commit `96972866e1c065ed5da9655bba199aca5aefca21`.
- Strengthened `.github/workflows/validate-storefront.yml` with a relative CommonJS import-resolution check across all `api/` and `lib/` JavaScript files in addition to syntax checks. Workflow update commit: `b48568992506c5df518ce2a09ce526b99c464f77`.
- CI run `48275324283` for the handler-import fix was in progress at ledger update time; final result not yet recorded.
- The failing Preview is not accepted as a passing test. Re-run the same HTTP checks against the next READY deployment after the import fix; confirm API responses and absence of process-exit errors before continuing.

### Next
1. Verify the import-resolution CI check passes on the latest branch head.
2. Verify a READY Preview for the fixed monolith.
3. Re-run homepage, public catalogue, policies, reviews, admin session and setup-status smoke checks.


## Stage: Preview smoke tests — monolith recovered

Updated: 2026-12-09

- Fixed-code Preview deployment: `dpl_A7cN3bzfwALso6ThiVmWWzpaLtLK`
- Preview URL: `[historical Preview URL omitted]`
- Deployment state: READY; source commit `50609d46f1029b958869ec6dd891acb721dbdeeb`.
- GitHub Actions run `48275358094` (run #56) passed, including JavaScript syntax checks and relative CommonJS import resolution across server files.
- Repeated HTTP smoke checks on the latest READY Preview: 15 paths checked; 10 returned expected HTTP 200, one invalid review slug returned expected HTTP 404, and four protected admin endpoints returned expected HTTP 401 without a session.
- HTTP 200 paths: `/`, `/shop/`, `/product/`, `/cart/`, `/faq/`, `/policies/`, `/api/products`, `/api/policies`, `/api/admin/auth/setup-status`, `/api/checkout-status`.
- Expected HTTP 404: `/api/reviews?slug=invalid` (`product_not_found`).
- Expected HTTP 401: `/api/admin/auth/session`, `/api/admin/products`, `/api/admin/reviews`, `/api/admin/policies`.
- Catalogue and published-policy APIs returned empty arrays. This is consistent with the verified current database state: no published products and no published policies. No fake data was created.
- Checkout status remained disabled (`enabled: false`, `status: preparing`).
- The previous API startup error group is associated with old deployment `dpl_5r8KQYMePnxcj24ZBFpVrRBQwaTc`; the fixed deployment returned expected API responses.
- POST/write-path tests, authenticated owner workflows, image upload, review submission/moderation, browser interaction and mobile layout testing remain outstanding. The smoke suite does not claim those passed.

### Next
1. Perform authenticated admin workflow tests without exposing or requesting the owner's password.
2. Review remaining public write handlers for abuse controls and origin enforcement.
3. Continue genuine catalogue, policy, support-email and Paystack readiness checks before production promotion.


## Stage: Additional API security review

Updated: 2026-12-09

- Public review intake now uses the shared Vercel client-IP extraction helper, preferring `x-real-ip` and falling back to the first `x-forwarded-for` entry. Email and IP rate-limit keys remain hashed before storage.
- Admin login now creates the session, updates the user timestamp and writes the audit event in one PostgreSQL statement. The session cookie is set only after the statement succeeds.
- Existing write-handler review: public review POST enforces same-origin and DB-backed email/IP throttles; admin login/setup/logout enforce same-origin; admin product create/update/archive/image upload, policy writes and review moderation use `requireAdmin(..., true)` for owner session plus same-origin enforcement.
- CI passed for review IP extraction commit `600fc48dc3d6a80e892c48cc07d9ba35a9e0a1bd` in run `48275697006`, and for atomic login commit `9a6ff172707ea8b2790b373b037857f40ddf4588` in run `48275744221`.
- The new application-code commits are on the development branch but are not yet deployed to Preview. Vercel deployment API returned HTTP 402 `api-deployments-free-per-day` with retry-after 86400 seconds. No plan, billing, or team settings were changed. The last verified fixed Preview remains deployment `dpl_A7cN3bzfwALso6ThiVmWWzpaLtLK` at commit `50609d46f1029b958869ec6dd891acb721dbdeeb`; it includes the fixed monolith startup and admin setup/login rate limiting, but not the subsequent public-IP helper and atomic-login refinements.

### Logged blocker
- Vercel's free daily deployment API quota prevents a new Preview build for the latest application commits until the quota resets or the owner resolves the Vercel plan/billing restriction. Do not promote an older Preview as if it contains the latest commits.

### Next
1. After Vercel deployment quota is available, deploy the latest development HEAD and rerun the API smoke suite.
2. Perform authenticated admin write-path tests (product draft creation, image upload, policy save, review moderation) with the owner's existing session; do not request or log the password.
3. Proceed to genuine product/supplier/shipping verification, accurate policy publication, support mailbox verification and Paystack USD settlement confirmation.


## Stage: Neon Preview branch alignment

Updated: 2026-12-09

- Confirmed the Vercel Preview deployment uses Neon child branch `br-wandering-heart-aw72hnsu` (`preview/development/storefront-build`), while Production is attached to default branch `br-sparkling-scene-aw9rrrrt` (`main`).
- Preview branch contains the existing owner account (1 active admin), while main currently has 0 admin users. Preview branch has 0 products, 0 policies and 0 reviews. No customer or product records were added.
- Discovered Preview branch did not yet contain either `review_submission_limits` or `admin_auth_attempt_limits`; the migrations previously applied to main had not propagated to the existing child branch.
- Applied both additive table/index migrations to Preview branch `br-wandering-heart-aw72hnsu` in one transaction. Both tables are now present in the actual Preview database.
- Main branch still has the same migration tables from the earlier application. Production owner provisioning remains outstanding: the main branch currently has no admin user, and the one-time setup token was previously deleted. Before production, create the production owner using a temporary Production-only setup token, then remove that token again; do not copy the Preview password/session into Production.
- The existing Preview smoke test remains read-only. Authenticated write tests have not been run.

### Next
1. After deployment quota resets, deploy the latest application HEAD so public review IP extraction and atomic login are included.
2. Verify the new deployment uses the Preview Neon child branch with both limiter tables present; perform authenticated admin tests.
3. Before Production promotion, provision the owner on Neon main securely and verify the Production environment points to main.


## Stage: Supplier sourcing research — leads only

Updated: 2026-12-09

- Reviewed public supplier listings for portable blenders, kitchen appliances and fulfilment terms. No supplier has been verified by a test order or direct confirmation; no product has been published.
- Trustpoint (Giddam Varieties Trustpoint) publicly lists a FreshGo HM-03 380ml rechargeable blender at ₦8,000 (MOQ 1), an Ultra-Blend 6-blade portable juicer at ₦12,010 (MOQ 1), and Silver Crest SC-1589 at ₦40,000 (MOQ 1). Site claims delivery to all states; its shipping page lists Rivers at ₦5,000 / 3–7 days. Its published ordering guide says online payment is not live yet and payment is confirmed by contact/WhatsApp. No public confirmation found for blind dropshipping, direct dispatch to the NEXSORA customer's address, live stock or product image rights.
- Trustpoint Laundry category currently lists 0 products; portable garment steamer not confirmed from this source.
- Jiji listing from HandyMart Nigeria advertises a portable rechargeable juicer cup at ₦7,000 and gives a Lagos Island address. Seller profile shows Verified ID but only 1 feedback on the opened listing. This is an unverified lead, not a vetted supplier; Jiji itself advises buyers to inspect goods and avoid advance payment.
- Rehmie Wholesale lists multiple small appliances at MOQ 10 and 2–7 day delivery, and publishes an escrow process where the buyer inspects goods before supplier payment is released. The MOQ makes it a poor fit for zero-inventory, one-at-a-time fulfilment unless the supplier offers an exception.
- Source URLs: https://www.trustpoint.com.ng/category/home-appliances ; https://www.trustpoint.com.ng/how-it-works ; https://www.trustpoint.com.ng/shipping-returns ; https://www.trustpoint.com.ng/category/home-appliances-laundry ; https://jiji.ng/lagos-island-west/kitchen-appliances/portable-rechargeable-juicer-blender-cup-dDVDioa36pHypP4BDZ69gPVM.html ; https://wholesale.rehmie.com.ng/categories/small-kitchen-appliances ; https://wholesale.rehmie.com.ng/escrow-policy
- Manual verification still required: current stock, exact model/specification, order-by-order direct-to-customer dispatch, blind shipping/branding, exact delivery quote, return/warranty process, payment terms and written image-use permission.

### Next
1. Obtain supplier answers to the fulfilment questions before selecting a product for publication.
2. Continue policy preparation as unpublished drafts only until shipping and returns terms are confirmed.


## Business constraint clarification: international target market

Updated: 2026-12-09

- Binding market requirement: NEXSORA targets customers in the United States and Europe. Nigeria is the business operating base, not the intended customer market.
- Storefront commercial currency requirement: USD for product prices, shipping, taxes, totals and Paystack transactions, subject to payment provider approval and supported settlement.
- Nigerian domestic suppliers found in preliminary research are NOT approved for launch unless they explicitly confirm reliable international fulfilment to US and European customer addresses, export/shipping documentation, tracking, returns handling and acceptable delivery costs.
- Sourcing priority must shift to suppliers/fulfilment partners with stock in the US and/or Europe, or suppliers with verified economical international direct-to-customer delivery. Prefer fulfilment close to target buyers to reduce delivery time, customs friction and return costs.
- Do not publish products or activate checkout until target-country delivery zones, shipping rates, delivery estimates, duties/tax treatment, returns/refunds and payment settlement are verified for the US and the specific European countries served.
- Paystack USD acceptance and settlement for the Nigerian business remains unverified; never infer approval from account setup or USD display preferences.
- Previous Trustpoint, HandyMart and Rehmie research remains research-only and is not evidence of international fulfilment suitability.

### Updated next steps
1. Keep Vercel/Preview security hardening sequence intact; do not promote to production.
2. Replace Nigeria-only supplier research with US/Europe-compatible supplier and fulfilment research.
3. Define initial target countries and fulfilment coverage; do not imply all of Europe until country-by-country delivery and tax/returns support are verified.
4. Verify Paystack international card acceptance, USD processing and settlement to the Nigerian business.
5. Configure accurate USD pricing, shipping/tax disclosures, returns, privacy and terms for the actual launch countries.
6. Publish only products with verified supplier stock, international delivery, product specifications and image rights.


## Fulfilment strategy decision: DSers + overseas warehouses

Updated: 2026-12-09

- Owner has confirmed DSers as NEXSORA's intended sourcing and order-fulfilment platform for the US and European target markets.
- Source products through DSers/AliExpress and select supplier variants with genuine US or relevant European/local warehouse stock where available. Use destination-specific supplier mapping (Advanced Mapping) so US orders route to US-stock suppliers and European orders route to suitable EU/nearby-stock suppliers.
- Warehouse availability is supplier-, product-, variant-, destination- and date-specific. Verify exact variant stock, Ship From, Ship To, shipping method, shipping charge and current delivery estimate before publishing or accepting an order. A warehouse label alone is not a delivery guarantee; DSers documentation says delivery depends on stock, processing and shipping service, and it does not automatically switch to another country's supplier mapping when local stock runs out.
- DSers is the sourcing/order-management automation layer; physical storage, packing, dispatch, returns and actual delivery are performed by the selected AliExpress supplier or agent/fulfilment partner, not by DSers itself.
- NEXSORA uses a custom-built Vercel/Neon storefront, not a currently connected standard DSers channel. DSers lists several native integrations and an Open API, but a plug-and-play connection to this custom storefront has not been verified. Before launch, choose and test a supported integration route: DSers Open API/custom connector if available and approved, or a documented manual/semi-automated order workflow with tracking updates. Do not claim automatic fulfilment until end-to-end sync is implemented and tested.
- Supplier selection standard: prefer US/EU warehouse stock; verify exact SKU/variant, stock status, ship-to eligibility, shipping method/cost, delivery estimate, tracking, packaging/branding, returns address and refund handling. Maintain a backup supplier for each published SKU; note DSers country mapping does not automatically fail over when a local supplier runs out.
- Start with the US and only those European countries for which shipping, taxes/duties, consumer returns and payment acceptance have been verified. Do not advertise blanket 'worldwide' or 'all Europe' shipping.
- Previous Nigeria-only supplier leads are excluded from the launch supply pool unless a supplier separately proves reliable international fulfilment under these requirements.

### Next DSers implementation sequence
1. Confirm the initial target countries (US first, then selected European countries).
2. Build a product sourcing scorecard using DSers results: landed cost, exact ship-from warehouse, stock, ship-to country, shipping method/cost, delivery estimate, tracking, supplier history and return terms.
3. Select one test product and map its exact variant separately for each target market.
4. Verify the custom storefront ↔ DSers order import, supplier order placement, tracking sync and failure handling before enabling live checkout.
5. Keep products unpublished until a real fulfilment test validates delivery and returns.


## DSers integration feasibility clarification

Updated: 2026-12-09

- DSers officially supports custom storefront workflows through CSV import/export. Its current integration directory explicitly describes CSV as the bridge for custom-built storefronts that are not directly supported. Product CSV import requires Product ID and SKU; supplier SKU mapping is completed in DSers. Order CSVs can then be uploaded for supplier fulfilment, with manual review/placement in DSers.
- A direct API integration is technically possible in principle, but it is NOT an ordinary merchant toggle or confirmed plug-and-play connection. DSers Open API developer registration is intended for developers building a Supplier App or Channel App; registration is reviewed, and API documentation/sandbox access are provided after approval. Do not begin production API implementation or promise automatic fulfilment until DSers approves the application and provides the current API contract, authentication method, scopes, sandbox and app review requirements.
- Recommended rollout: Phase 1 CSV bridge (export paid/eligible NEXSORA orders, import into DSers, manually review supplier/shipping and place orders, then import/sync tracking back into NEXSORA). Phase 2 pursue DSers developer approval for a Channel App and implement API automation only after access is granted.
- Official references checked 2026-12-09: https://help.dsers.com/partner-account-registration-for-third-party-app-integrations-2/ ; https://www.dsers.com/en/integration ; https://help.dsers.com/dsers-doesnt-support-your-platform-use-csv-upload-to-connect-your-store/ ; https://www.dsers.dev/ .
- This supersedes any earlier assumption that a custom Vercel storefront can immediately connect to DSers through a generally available merchant API. No DSers account has been connected and no integration has been tested yet.


## DSers CSV fulfilment bridge — implemented in development

Updated: 2026-12-09

- Merged PR #1: https://github.com/Nexora-Apparel/nexsora-storefront/pull/1
- Squash merge commit: `deb43cd5cdf4197963788ad39c7a73c931dfa198`.
- Feature branch head before merge: `91384ecbc20b752712198cd9a4e5fc810074d92c`.
- GitHub Actions run `48278125385` completed SUCCESS on feature head; syntax checks, browser module checks, relative CommonJS import resolution and DSers CSV unit tests all passed. The DSers test suite contains 3 tests.
- Added additive migration `database/migrations/0004_dsers_product_skus.sql`: immutable unique SKU for each product, generated with an NXS- prefix. Product slug changes do not alter the DSers SKU.
- Applied migration to Preview Neon child branch `br-wandering-heart-aw72hnsu`. Read-only verification confirms `products.dsers_sku` exists, is NOT NULL and has a generation default. Production main branch was not changed.
- Added authenticated monolith route `GET /api/admin/dsers/export?type=products|orders`, implemented under `lib/handlers/admin/dsers-export.js`. No extra API function was added; `api/index.js` remains the single serverless entry point.
- Product export follows DSers template columns: Product ID, SKU, Supplier URL, SKU (Supplier SKU). IDs are product UUIDs; SKUs are stable NXS identifiers. Supplier URL is included only when the saved supplier reference is a valid HTTP(S) URL; supplier SKU remains blank for mapping inside DSers.
- Order export follows DSers order CSV fields. It includes only orders with status paid/processing and a non-null payment_verified_at. It validates destination country (full name), address, province, city, postal code and phone. Address2 defaults to "Not Applicable" if absent. If any eligible order has incomplete required delivery data, the export fails closed with order numbers rather than silently omitting those orders.
- Added two download controls to the existing Admin > Products view. No storefront redesign or checkout activation was made.
- Added 3 Node tests for CSV quoting, shipping-address normalization and rejection of country codes/incomplete address data.
- DSers remains a manual fulfilment bridge at this stage: import the product CSV, map each product SKU to the supplier SKU and destination-specific warehouse inside DSers, then upload paid-order CSVs. The owner must review destination, supplier warehouse, stock and shipping method and place supplier orders manually. No automatic DSers order placement or tracking sync is claimed.
- The order export route is built for the existing orders schema, but checkout is still disabled and no paid production/preview orders exist; therefore real order CSV import has not yet been end-to-end tested.
- No Preview deployment or live DSers account connection has been confirmed for this merge. Vercel Preview deployment remains subject to deployment quota and must be verified before runtime acceptance.

### Next DSers stage
1. Deploy merged development head to Preview and verify authenticated product CSV download.
2. Configure a DSers CSV-upload account, import product CSV and map a real test product to a supplier/warehouse.
3. Complete a controlled test order only when checkout/payment and test-order budget are available; validate the order CSV against DSers' downloaded template and verify tracking/returns workflow.
4. Apply migration 0004 to Production main only before any production deployment containing code that reads `dsers_sku`.
5. Pursue DSers Open API Channel App approval for later automation; retain CSV fallback until the API access and end-to-end tests are complete.


### Preview deployment and runtime smoke check — DSers bridge

Updated: 2026-12-09

- Preview deployment: `dpl_Ct1NB9nZBSNSYDcTHy1FnnNJPcdS`, READY, source commit `deb43cd5cdf4197963788ad39c7a73c931dfa198`.
- Preview URL: [historical Preview URL omitted]
- Runtime smoke checks: storefront `/` HTTP 200; admin `/admin/` HTTP 200; public catalogue `/api/products` HTTP 200 (empty catalogue as expected); checkout status HTTP 200 and remains disabled; both DSers export endpoints return HTTP 401 without an authenticated owner session (expected access control).
- Preview Neon schema read confirms `products.dsers_sku` is NOT NULL and has the expected NXS-prefixed generated default.
- Authenticated export downloads and a real DSers CSV import were not tested because no owner browser session was available in the smoke-test context and no DSers account is connected. No order data exists; checkout remains disabled.
- Production database main branch has not received migration 0004; do not promote this application code to Production until migration 0004 is applied to main and runtime checks pass.


### Production schema preparation — DSers SKU migration

Updated: 2026-12-09

- Applied additive migration 0004 to Production Neon main branch `br-sparkling-scene-aw9rrrrt`. No product, customer, order or admin records were inserted or changed.
- Read-only verification confirms `products.dsers_sku` exists on main, is NOT NULL, and has the NXS-prefixed generated default. The unique index was created by the migration.
- Preview and Production database schemas now both support the merged DSers product export code. This does not enable checkout, create products, provision the Production owner or promote the storefront.


## Target DSers automation model — custom Channel App

Updated: 2026-12-09

- Owner's required operating model: import products from DSers into NEXSORA; customer pays NEXSORA; customer order synchronizes into DSers; DSers prepares supplier order; owner only needs to pay supplier; supplier ships directly; DSers returns tracking and fulfilment status to NEXSORA automatically.
- Confirmed by official DSers Channel App API documentation: a Channel App can receive product create/update/delete pushes from DSers, expose product list/link/details back to DSers, provide order list/details to DSers, and receive order-status and fulfilment/tracking callbacks. This API architecture is specifically intended to connect custom sales channels. Source: https://www.dsers.dev/api/channel_app_api .
- DSers developer registration and app review are mandatory before production installation: https://help.dsers.com/partner-account-registration-for-third-party-app-integrations-2/ . After approval, DSers provides API docs, sandbox and submission guidance. OAuth2 is used for API access and merchant app installation: https://www.dsers.dev/auth_service .
- DSers does not provide universal automatic supplier payment for every sourcing channel. For AliExpress, current official DSers guidance says orders sync into DSers but the merchant still selects shipping, places the supplier order and pays on AliExpress; tracking and store fulfilment sync after payment. Source: https://www.dsers.com/help/auto-sync-tracking-numbers-to-your-store/ and https://help.dsers.com/fulfilling-customer-orders-how-to-place-pay-for-supplier-orders/ . Thus requested 'I only pay' workflow is achievable with AliExpress once order auto-sync is connected, with a manual supplier-order placement step as well as payment; DSers reduces the remaining work to review/select shipping/place/pay.
- DSers documents automatic supplier order placement for supported Alibaba and Agent workflows when configured; supplier/channel and account eligibility must be verified. Source: https://www.dsers.com/features and https://www.dsers.com/help/dsers-settings-modules-overview-and-how-to-navigate/ . Therefore fully automated supplier order submission may be possible with an eligible Agent/Alibaba channel, while payment/quote conditions need confirmation with DSers.
- NEXSORA custom storefront is not currently a native DSers channel. CSV is manual and does not provide real-time product push, order sync or tracking callbacks. CSV remains fallback only, not the target architecture.
- Architecture decision: pursue DSers Channel App approval and implement the official Channel App contract inside the existing monolith (one Vercel Serverless Function in api/, route handlers under lib/handlers/). Implement OAuth install/authorization, store authorization status, DSers product push/list/details/link endpoints, order list/details endpoints, status/fulfilment callbacks, idempotency, signature/auth verification, retries, event logs and admin mapping. Do not invent API schemas: wait for approved developer docs/sandbox before writing contract-specific handlers.
- No claim that automation is live. No DSers developer application submitted or approved; no DSers account connected; no end-to-end tests performed. Existing CSV export feature is fallback and should not be represented as full integration.


## Full DSers automation target — verified capability boundaries

Updated: 2026-12-09

- Owner requirement: import products from DSers into the custom NEXSORA storefront; after a customer order, synchronize order details to DSers, have DSers route the order through the mapped supplier/warehouse, return tracking and status to NEXSORA, and leave the owner primarily responsible for supplier payment and exception handling.
- DSers official Channel App API documentation describes DSers pushing imported products into a channel store (create product API), pulling product lists/details from a channel store, pulling channel order lists/details for supplier processing, and pushing order status/fulfillment tracking back to the channel. This is the correct API integration type for NEXSORA, not the Supplier App API.
- DSers developer programme is for teams building a custom Channel App; developer registration is reviewed. API docs, sandbox and app submission guidance are provided after approval. OAuth2 client credentials are documented for app access. This is not a normal merchant-side integration switch.
- Official API docs do not establish that an AliExpress supplier order can be automatically placed and paid without merchant action. DSers' current official AliExpress workflow says the merchant manually selects shipping, clicks Place Order, and pays on AliExpress; tracking/status synchronisation is automatic after payment. DSers says automatic supplier order placement is supported for Agent (and the Settings guide lists this for Agent), but payment and the exact NEXSORA custom-channel compatibility must be confirmed with DSers before promising a pay-only workflow.
- DSers current integrations page identifies CSV as the supported file bridge for custom-built storefronts without a direct integration. Therefore current merged CSV bridge remains a valid fallback but does not provide real-time automatic order import, product push or tracking webhooks.
- Recommended implementation path: apply for DSers Channel App developer access; build the NEXSORA Channel App integration against the approved sandbox and current API contracts; implement product push from DSers to NEXSORA, order list/detail APIs, status/fulfillment update APIs, idempotency, webhook/polling reconciliation, and error handling. Separately validate supplier automation with DSers Agent/Alibaba if owner requires only payment approval. Until DSers confirms these supplier-side capabilities for the selected source, AliExpress workflow must retain manual Place Order + Pay steps.
- Official sources checked 2026-12-09: https://www.dsers.dev/api/channel_app_api ; https://www.dsers.dev/ ; https://www.dsers.dev/auth_service ; https://help.dsers.com/auto-sync-tracking-numbers-to-your-store/ ; https://help.dsers.com/dsers-settings-modules-overview-and-how-to-navigate/ ; https://www.dsers.com/en/integration .
- No DSers developer application has been submitted, no DSers account is connected, and no live/sandbox API call has been tested. Do not claim the full automation is implemented or available yet.


## Stage: Storefront completion audit — 2026-12-09

- Repository access confirmed: `Nexora-Apparel/nexsora-storefront`; active working branch: `development/storefront-build`; Vercel project: `nexsora-storefront`.
- Latest Vercel Preview deployment discovered for the working branch: `dpl_Ef24dHvyastvy56gbBXzrZ3E2D5M`, state READY, source commit `11e3d38c4ce7f4efc27b811f9df93f70ffc1640f`, preview URL `[historical Preview URL omitted]`.
- Source audit confirms homepage, shop, product detail, cart, FAQ, policies, admin workspace, monolithic API, Neon-backed catalogue, review intake/moderation, and DSers CSV export code are present in the development branch.
- Confirmed incomplete launch blockers in source and existing ledger: homepage still says the store is coming soon; catalogue contains zero published products; published policy records are zero; cart checkout is intentionally disabled; server-side payment initialization/callback/verification is not implemented; no order/customer message operations are fully connected in the admin overview.
- The current checkout status handler is only a fail-closed readiness/config endpoint and is not a payment processor. Existing UI uses USD throughout; Nigeria NGN localization and the future Squad international payment route are not implemented.
- Existing trust/policy editor supports shipping, returns, privacy, terms and contact content, but content must be accurate to verified US/EU supplier fulfilment and selected launch countries before publication.
- Existing review submission/moderation and DSers CSV workflow are implemented in source; DSers Channel App approval/API access remains pending. Do not represent either full DSers automation or payment processing as live.
- Public HTTP inspection of the new Preview URL could not be completed from the web inspection client; deployment READY confirms deployment state, not live functional acceptance. Prior ledger records a successful 15-path smoke test on an earlier Preview, but later code changes still require fresh runtime validation.
- No application source or production configuration changed during this audit. This entry records findings only.

### Completion sequence from this audit
1. Verify current Preview runtime and run the latest source validation workflow.
2. Complete the real catalogue using verified products, supplier mapping, images/rights, destination stock and shipping costs.
3. Finalize and publish accurate store policies for the actual initial US/EU delivery countries.
4. Complete customer order lifecycle and admin operations.
5. Implement payment architecture only after store data and fulfilment rules are stable: Paystack for Nigeria and Squad for eligible international USD checkout, with server-side initialization, webhook verification, idempotency and currency-safe order records.
6. Complete browser/mobile, security and end-to-end acceptance before production promotion.


## Stage: Remove image rights source field — 2026-12-09

- Removed the mandatory "Image rights source" input from the owner product editor.
- Removed the client-side requirement to enter a source string when uploading a product image. The image alt-text requirement and explicit image-rights confirmation checkbox remain.
- Updated the image upload API to omit `rights_source` from new image inserts while retaining the image-rights verification timestamp.
- Added migration `0005_optional_product_image_rights_source.sql` to make the existing `product_images.rights_source` column nullable without deleting any previously recorded source values.
- Changes are on `development/storefront-build`; no production deployment or database migration application is claimed.
- Commits: `3419e3209e0925f3cfbd60aee50e1cdf5b8ff2ad` (admin form), `c35711dd5bd3b11d72d1b1567342f9dd868d64f0` (upload UI), `71c6d0fa6f3dbb104ee4b07268d464c68a70ff0c` (upload API), `2e9e39ea157ff486b4c05925f3ca12b4dfa0b3dd` (migration).
- Next: apply migration to Preview, run CI, then verify image upload from the Preview admin workspace.


## Stage: Simplify product publication — 2026-12-09

- Removed the three manual publication verification checkboxes for supplier, shipping and image rights from the owner product editor.
- Removed the corresponding client payload fields and server-side boolean requirements. Existing supplier reference and supplier cost fields remain optional product metadata; no verification timestamps are fabricated or updated by publication.
- Product publication still requires a real uploaded product image and descriptive alt text. Image uploads remain restricted to JPEG, PNG or WebP up to 3 MB; the editor reminds the owner to upload only images they own or are authorised to use. The separate image-rights checkbox is removed.
- Added migration 0006 to remove the database constraint that forced all three verification timestamps to be populated before publication. Existing timestamp values and product records are preserved.
- This simplifies the owner's workflow; it does not verify supplier stock, shipping eligibility, costs, or image licensing. Those remain operational responsibilities and must be checked before accepting customer orders.
- Changes are on `development/storefront-build`; Preview migration/deployment and runtime checks are pending. Production was not changed.


### Publication simplification — Preview database verification

- Corrected migration 0006 to target the actual PostgreSQL-generated constraint name `products_check1` (the first migration attempt targeted a non-existent name and made no schema change).
- Applied `ALTER TABLE products DROP CONSTRAINT IF EXISTS products_check1` to Preview Neon branch `br-wandering-heart-aw72hnsu`.
- Read-only verification confirms the publication verification constraint is absent. The independent positive-price and non-negative supplier-cost constraints remain.
- Existing verification timestamp columns and their historical values were retained; the publication path no longer writes fabricated verification timestamps.
- The latest READY Preview deployment found during verification is `dpl_9ojmk1xAfq8oDYQjbEpbkkVvQrDd`, source commit `3dd3aaf60ca1587e38398beaa0e742765fd20535`, URL `[historical Preview URL omitted]`. It includes the sequential product-editor/API changes. The migration-file correction is documentation/schema-only and does not change deployed runtime code.
- Production database and Production deployment remain unchanged. Full authenticated browser test of the owner product editor has not been completed.


### Publication simplification — validation record

- GitHub Actions source validation run `48313896237` (run #88) passed on source commit `3dd3aaf60ca1587e38398beaa0e742765fd20535`. Checks included monolith API/handler syntax, browser module syntax, relative CommonJS import resolution and DSers CSV unit tests.
- GitHub Actions run `48313996607` (run #91) passed on migration correction commit `0bce1c880bc64161f357c83e78e74cba487cd453`.
- Static source verification confirms the product editor no longer contains the three verification checkboxes or their client-side field references.
- Browser-based authenticated editor verification remains outstanding: the available web inspection client returned an internal access error, and the container environment could not resolve the Preview hostname. Vercel deployment state is READY, but that is not equivalent to an authenticated UI test.


## Stage: Homepage collection card click-target fix — 2026-12-09

- Owner reported that the Home essentials, Lifestyle finds and Personal care collection cards on the homepage were not responding to taps/clicks.
- Confirmed all three tiles already pointed to the correct category URLs: `/shop/?category=home`, `/shop/?category=lifestyle`, and `/shop/?category=personal-care`; the shop filter supports all three category values.
- Hardened the anchor hit area in `src/styles/storefront.css`: collection cards now render as block-level links, decorative visual/meta descendants do not intercept pointer events, and keyboard focus is visibly indicated.
- No layout redesign, destination changes, catalogue changes or payment changes were made.
- Source commit: `7e4cc66a7aacfed9ea348998dd0e521e75f13970`.
- Preview deployment, CI and real-device tap verification are pending; do not claim the issue is fixed in the deployed site until those checks pass.


## Stage: Render published out-of-stock product details — 2026-12-09

- Owner reported that the published Portable Mini Garment Steamer URL showed the generic “Product not available” state.
- Preview Neon read confirms the product exists with `publish_status='published'`, `stock_status='out-of-stock'`, price `1599` USD cents ($15.99, owner-entered), and one uploaded product image with descriptive alt text.
- Root cause: `src/product.js` treated an out-of-stock product as if the product record did not exist, hiding the entire detail page.
- Updated product detail rendering to show any published product returned by the active catalogue, regardless of stock status. Out-of-stock products now display their product details and an “Out of stock” label; the add-to-bag control remains disabled and reads “Out of stock”. Missing/unpublished products still use the unavailable state.
- No price, stock, supplier, publication or production database values were changed. This is a display-only source correction.
- Source commit: `b2da98b72bf429f07fb322a5c83f1872c8a4cd85`.
- CI and Preview deployment/runtime verification are pending.

### Deployment gate update

- GitHub Actions run `48316292324` (run #96) passed for source commit `b2da98b72bf429f07fb322a5c83f1872c8a4cd85`.
- Vercel Preview deployment was not created: Vercel returned HTTP 402, resource `api-deployments-free-per-day`, with retry-after 86,400 seconds (>100 deployments in the current 24-hour window).
- Production was not targeted or changed. The source fix is committed and CI-validated but is not yet deployed; the existing Preview URL still serves the previous build until Vercel permits a new deployment.


## Stage: Display compare-at price on product detail — 2026-12-09

- Finding: the public product API returned `compareAtUsdCents: 1999` for the Portable Mini Garment Steamer, but `src/product.js` rendered only `priceUsdCents`.
- Change: product detail now renders a higher compare-at price as a struck-through amount beside the current selling price; it omits the compare-at amount when absent or not higher than the selling price.
- Product data was not changed. Current price remains $15.99 and compare-at price remains $19.99.
- Commit: `390e2f4ae1c0ae0fd0c5de5bbf3ce359fd2be495`.
- Deployment and CI validation: pending.


## Stage: Replace homepage coming-soon messaging — 2026-12-09
- Updated `index.html` on `development/storefront-build` to remove the inaccurate “THE STORE IS COMING SOON” label and copy stating the first edit is still being prepared.
- Replaced it with accurate copy directing visitors to the currently published portable mini garment steamer product page (`/product/?slug=portable-mini-garment-steamer`).
- Source commit: `17e6e461d2fcbfddae34ec15b1c2712237b9aa23` (`fix(storefront): replace coming soon homepage message`).
- This is a Preview-branch source change only. Deployment, CI validation, and browser verification are pending; Production is unchanged.


## Stage: Preview smoke test and homepage deployment blocker — 2026-12-09
- GitHub Actions validation run `48324032119` (run #101) completed successfully for homepage source commit `17e6e461d2fcbfddae34ec15b1c2712237b9aa23`.
- Runtime smoke checks against the latest available READY Preview deployment `[historical Preview URL omitted]` returned HTTP 200 for `/`, `/shop/`, `/product/?slug=portable-mini-garment-steamer`, `/cart/`, `/policies/`, `/faq/`, and `/admin`.
- `GET /api/products` returned the published portable mini garment steamer at USD 15.99 with compare-at USD 19.99 and API stock status `in-stock`. This API status is not supplier verification; actual supplier inventory and destination fulfilment remain unconfirmed.
- `GET /api/policies` returned an empty published-policy list. `GET /api/checkout-status` returned `enabled:false`, status `preparing`; checkout remains safely disabled.
- Attempted Preview deployment of latest ledger commit `4c698eb2226f76d262bc6cd6262632ec30f23463`; Vercel rejected it with HTTP 402 `api-deployments-free-per-day`, retry-after 86400 seconds. No CLI/local source path is available in this session, so no fallback deployment was attempted. Existing Preview remains on commit `2f8d0986073e0e763b1bd0389e1a8d9b1f986c58`; homepage copy update is committed but not deployed.
- Production remains unchanged. Next gates: deploy homepage copy when Vercel quota permits; confirm supplier inventory and US/EU fulfilment; publish only accurate policies; then implement and test payment/order workflows.


## Stage: Manual order fulfilment workspace — 2026-12-09

- Owner decision: continue with manual supplier ordering and fulfilment while the DSers Channel App review is pending. DSers automation/API credentials remain deferred; the existing product/order CSV exports remain available.
- Added owner-authenticated `GET/PATCH /api/admin/orders` through the single `api/index.js` dispatcher. The queue exposes only payment-verified orders and includes item snapshots, customer delivery details, totals, supplier order reference, carrier, tracking number/URL and private fulfilment notes.
- Added strict status progression: `paid → processing → shipped → delivered`. The endpoint rejects unpaid/unverified orders, invalid transitions and non-HTTPS tracking URLs. It cannot mark an order paid, refund an order, or change payment verification.
- Added Preview schema migration `0007_manual_fulfilment_metadata.sql` and applied its seven nullable fulfilment columns to Neon Preview branch `br-wandering-heart-aw72hnsu`. Production schema was not changed.
- Added an Orders & fulfilment section to the owner workspace with search, stage filter, refresh, supplier reference, tracking and internal notes.
- Saving fulfilment details is an internal admin operation only; it does not place supplier orders, send customer emails, or generate tracking data. Supplier ordering and customer communication remain manual.
- Source commits: `04fc14c625331f8887f636b1c301745b8648d581` (API handler), `998ab5f2429c1097b24f6eb90e9b792369dd0c97` (migration), `78a89473e2f78b98cb80514c4d3bea39b75b2dcc` (API route), `ff83847e18e73c54e3c8738f80466be61eaf8781` (admin UI), `0ac934000f36f9845c91b1357dac6962d5887626` (admin behaviour).
- Runtime validation and CI status are pending. The latest known Vercel daily deployment quota block remains in effect; do not claim the new workspace is live until a fresh Preview deployment and tests succeed.
- No orders currently exist in Preview Neon, so order transitions have not yet been exercised against a real order. Production remains unchanged.


## Stage: Preview deployment, validation and manual customer email drafts — 2026-12-09

- Retried Vercel Preview deployment successfully after the daily deployment quota became available. Manual fulfilment API and owner UI deployment: `dpl_9o1ZeDR3Ea6r82a74BaJSVqatu2w`, READY, commit `86f8688f8396a377574bf54ce995aa5d55870954`.
- Added manual customer email drafts to the order workspace: payment confirmation (only for payment-verified orders), shipment update (only after shipped status), and delivery confirmation (only after delivered status). Drafts include the order summary and available tracking information; owner copies and sends them manually. No email provider or automatic sending is configured.
- First CI run for the email-draft change failed because a literal escaped newline was inserted into `admin/admin.js`. Corrected in commit `dfcf26218108063f13d787993e60c4785d227235`.
- GitHub Actions run #111 / `48362622288` for `dfcf26218108063f13d787993e60c4785d227235`: SUCCESS.
- Latest Preview deployment: `dpl_BLX48jSQDCXhAtwfrMTVonTeNFX9`, READY, URL `[historical Preview URL omitted]`, commit `dfcf26218108063f13d787993e60c4785d227235`.
- Runtime checks: homepage HTTP 200; owner admin HTTP 200 and contains Orders & fulfilment; admin JS HTTP 200 and contains email draft generation/copy controls; `/api/checkout-status` HTTP 200 with `enabled:false`; unauthenticated `/api/admin/orders` returns HTTP 401 as expected.
- Preview Neon migration 0007 confirmed all seven fulfilment metadata columns. Production database, production deployment and live payment settings remain unchanged.
- No real Preview orders exist; state transitions and generated email content have not been exercised against a genuine paid order. Do not treat email drafts as sent messages.
- Corrected previous pending status: fulfilment implementation and email-draft source validation are now complete on Preview. Physical supplier fulfilment and email delivery remain manual and untested.


## Stage: Shipping and returns policy drafts — 2026-12-09

- Owner-provided terms: a 30-day return/refund request window and an estimated 1–7-day delivery period, with possible delays caused by destination location or transport issues.
- Saved two **private, unpublished drafts** to Neon Preview branch `br-wandering-heart-aw72hnsu`: `shipping` and `returns`. No Production database records were changed.
- Shipping draft states an estimated 1–7 days after dispatch, explicitly not a guaranteed delivery date. It explains that destination, carrier, customs/local processing where applicable, weather, backlogs and transport interruptions can extend delivery time, and directs customers to support with their order number.
- Returns draft allows customers to contact NEXSORA within 30 days after delivery to request a return/refund, asks them to contact support before sending an item back, and explains that requests are reviewed and approved refunds depend on the payment provider. It preserves non-excludable consumer rights.
- No unconfirmed return-shipping fee, item-condition restriction, guaranteed refund-processing period, universal country coverage or supplier delivery promise was added.
- Public policies remain unpublished. Do not publish until the owner confirms the return conditions and supplier/carrier evidence supports the 1–7-day estimate for each launch destination.
- Contact: `hello@shopnexsora.store` and the existing WhatsApp support link.
- Database transaction succeeded; follow-up row verification and CI/deployment are pending. Checkout remains disabled; Production is unchanged.


## Stage: DSers destination-coverage review — 2026-12-09

- Owner states the intended fulfilment reach is the United States, European Union, Australia, United Kingdom and worldwide.
- Attempted to open the supplied account URL `https://m.dsers.com/application/import_list`; it is not publicly accessible in this session, so the signed-in Import List and its product-specific shipping data could not be inspected.
- Reviewed DSers public documentation. Import List supports checking product shipping details and changing destination country to inspect destination-specific costs; DSers instructs sellers to inspect Shipping Info by SKU and country for available methods, costs and delivery times.
- DSers Country-Based Supplier Selection supports different supplier/warehouse mappings by destination market, and an optional Global mapping for destinations without specific mappings. DSers states actual delivery depends on stock, processing time and shipping service; it does not guarantee a global shipping method or a universal delivery time.
- Therefore, worldwide reach is recorded as the owner's intended market scope, not independently verified coverage for every country or every product. The 1–7-day policy estimate is not yet supported for every destination.
- Next verification input required from the account: screenshots/export of the relevant product's Import List > Shipping Info for representative destinations (US, UK, EU destination countries, Australia and additional global destinations), showing SKU/variant, Ship From, supported method, shipping charge and estimated delivery range. A single “Global” rule is not evidence that every destination is served.
- Existing Shipping & Returns policy drafts remain unpublished. Checkout remains disabled. Production is unchanged.

## Stage: DSers shipping documentation research — 2026-12-09

- Owner asked to avoid a manual country-by-country screenshot exercise and requested that public DSers documentation be used to research the remaining fulfilment rules.
- Reviewed current DSers Help Center documentation: Shipping Settings (published about 5 months before review), Preset Shipping Methods by Mapped Suppliers (about 4 months), Find Reliable Suppliers with Faster Shipping (about 1 month), Order Failed? Fix Failed Orders Caused by Products (July 30, 2026), and Mapping Explained (about 6 months).
- Confirmed documentation findings:
  1. DSers Import List > product > Shipping Info exposes available shipping methods, cost and estimated shipping time after selecting the exact SKU and destination country.
  2. Country-based global rules are defaults only; DSers only offers methods supported by the supplier for that destination. Country-specific rules override Global; product-specific rules take priority over general country rules; manual order-card selection takes priority over automatic rules.
  3. Advanced shipping settings can constrain maximum delivery period and shipping cost, and can require tracking availability. If no supplier method meets the configured criteria, DSers leaves the method unselected for manual handling.
  4. DSers can show average shipping time/cost based on account order history over the previous three months for popular methods; methods without account history may show no historical value. These are estimates, not a guarantee.
  5. Supplier optimizer recalculates shipping cost and delivery time when the destination changes; supplier ratings alone are not enough to establish fulfilment reliability.
  6. DSers documents real order failures when the mapped supplier does not ship to the destination, the selected variant is unavailable, or a shipping method is unavailable. Its documented fallback is to find and remap to a supplier that supports the customer's address.
  7. Advanced mapping can route a variant by SKU and ship-to country, and documentation describes support for multiple supplier products per variant. This supports multi-market routing where configured; it does not establish that every supplier/product can serve every country.
- Operating decision: retain the owner's requested 1–7-day estimate as the current **provisional policy draft**, explicitly measured after dispatch and not guaranteed. Do not advertise it as verified actual transit time for all worldwide destinations until product-specific supplier data supports it. Retain the stated delay causes already included in the draft.
- No change to product data, supplier mapping, shipping rules, checkout settings, Production, or public policies was made during this documentation review. Existing policy drafts remain unpublished; checkout remains disabled.
- Public documentation cannot reveal the owner's private supplier/SKU availability, current inventory, shipping charges, exact country eligibility, or actual transit estimates. These remain unknown without the authenticated DSers account data or supplier confirmation.
- Documentation references reviewed:
  - https://help.dsers.com/shipping-settings-how-to-set-your-default-shipping-method/
  - https://help.dsers.com/how-to-preset-shipping-methods-by-mapped-suppliers/
  - https://help.dsers.com/how-can-i-find-reliable-suppliers-with-faster-shipping/
  - https://help.dsers.com/order-failed-how-to-fix-failed-orders-caused-products/
  - https://help.dsers.com/mapping-explained-how-dsers-knows-which-supplier-to-order-from/
- Next: use DSers product-specific shipping data when available; otherwise keep country eligibility and delivery promises conservative. Continue storefront completion independently of the private DSers review.


## Stage: Catalogue compare-at pricing — 2026-12-09

- Corrected the shop collection cards so a product with a valid compare-at price displays the original price struck through beside the current selling price, matching the product detail page behaviour.
- Added a dedicated catalogue compare-price style while preserving the existing storefront layout and responsive grid.
- Data source remains the product API's `compareAtUsdCents`; no price, stock, publication, supplier or checkout data was changed.
- Source commits: `a1418e97f59704f1ed668b698319b71d068a82e3` (shop card rendering) and `4807d3030408d9f6be6dbeeb4c9ff083161dc2d0` (catalogue styling).
- GitHub Actions validation runs #117 / `48370705034` and #118 / `48370714210`: SUCCESS.
- Vercel Preview deployments for both source commits are READY: `dpl_AHCWjZfRpPx7QxCwdxRxFfsPVF33` for the shop-card logic and `dpl_EjD6DJDH3J2r4UXunKoUBj3C7tJU` for the styling. Current Preview URL: `[historical Preview URL omitted]`.
- Runtime fetch checks returned HTTP 200 for `/shop/`, `/src/shop.js`, `/src/styles/catalogue.css`, `/api/products` and the steamer product page. Served JS/CSS contain the compare-at rendering and style; `/api/products` returns the steamer at $15.99 with compare-at $19.99. The static HTML fetch does not execute browser JavaScript, so visual rendering was not browser-tested.
- Preview and Production database records, payment settings, policy publication state and checkout availability were not changed.


## Stage: Preview catalogue and supplier-readiness audit — 2026-12-09

- Read-only audit of Neon Preview branch `br-wandering-heart-aw72hnsu` found one published product: Portable Mini Garment Steamer (product ID `ceb8407e-7ab6-448b-a90d-04934ee26fb9`).
- Confirmed stored public price is USD 15.99 and compare-at price is USD 19.99. This differs from the earlier discussion of a possible USD 14.99 selling price; no price change was made because the owner's final selection is not explicit.
- Product record currently has supplier cost USD 10.00, DSers SKU `NXS-7775A6232F04`, but no supplier reference and null supplier verification, shipping verification and image-rights verification timestamps. The product is marked published and in-stock in Preview, but these flags do not constitute independent supplier, inventory, destination-shipping or image-rights evidence.
- Decision: do not infer that stock, supplier mapping, shipping coverage or image rights are verified. Keep checkout disabled and do not make new delivery or availability claims. No database fields, product status, supplier mapping, pricing, Production settings or customer-facing policies were changed by this audit.
- Compare-at display work is present in Preview source commits `a1418e97f59704f1ed668b698319b71d068a82e3` and `4807d3030408d9f6be6dbeeb4c9ff083161dc2d0`; validation run #118 succeeded and the current Preview deployment is READY.
- Next catalogue work: resolve the explicit selling-price decision and complete supplier/SKU, stock, destination shipping and image-rights evidence before accepting paid orders.


## Stage: Category-specific catalogue empty states — 2026-12-09
- Updated `src/shop.js` so a selected collection with no available matching products receives a collection-specific empty state and a direct link back to the full catalogue.
- Restored the default launch empty state when the full catalogue has no available products; added a distinct temporary-unavailable message when the catalogue API has not loaded.
- Preserved existing catalogue layout, category routing, product records, product prices, stock values, publication states, cart behavior, and checkout configuration.
- Source commit: `461adad5346e539f5d685697505e9138be0ce3b9`.
- No database, supplier, fulfilment, policy, payment, or Production changes were made.


## Stage: Private supplier inventory requirements — 2026-12-09

- Owner clarified that the supplier reports approximately 18,000 units of stock and that the supplier ships worldwide, including the previously specified US, EU, AU, UK and other destinations.
- The exact supplier stock quantity is private operational data. It must never appear in public product API responses, storefront HTML, product pages, collection cards, structured metadata, customer emails, or checkout responses.
- Owner-only admin inventory may display the supplier quantity. Customer-facing availability remains a coarse status only (for example, In stock / Out of stock); never show exact counts, low-stock counts, or supplier inventory figures.
- Keep supplier inventory separate from NEXSORA's sellable/public stock status. Supplier quantity is an upstream snapshot, not a guaranteed reservation and not proof that a specific destination/variant can still be ordered at checkout.
- Destination coverage is configured against the supplier's stated worldwide service and the owner's supplied destination variants. At manual fulfilment, verify the selected variant, ship-to country, available shipping method, cost and estimate in DSers before placing the supplier order. Do not advertise identical delivery times or charges worldwide.
- Fulfilment remains manual through DSers while API access/review is unresolved. Supplier/carrier generates tracking; owner records tracking in NEXSORA Admin and sends the shipment email manually.
- No database field, admin UI, public API, stock quantity, supplier mapping, checkout, or Production configuration was changed in this requirements-recording step. The 18,000 figure has not been assigned to a specific product/variant in the database.
- Implementation requirement: add an owner-authenticated supplier inventory field and admin-only display, keep public catalogue projection allow-listed and unchanged, validate non-negative integer quantities, and ensure inventory is never serialized by public handlers. Do not automatically decrement supplier quantity because no DSers inventory-sync/API integration is active.
- Status: requirements recorded; implementation and tests remain pending.


## Stage: Private supplier inventory admin field — 2026-12-09

- Added nullable `products.supplier_stock_quantity` (integer) and `products.supplier_stock_checked_at` (timestamp) through migration `database/migrations/0008_private_supplier_inventory.sql`; quantity is constrained to non-negative values.
- Applied the additive migration to Neon Preview branch `br-wandering-heart-aw72hnsu`. Production database was not changed.
- Owner-authenticated admin product listing now reads the private supplier quantity. Admin product create/update validates it as a non-negative safe integer and records the check timestamp when a quantity is supplied.
- Added a clearly labelled private supplier quantity field to the admin product editor and admin listing. This value is not part of the public catalogue API projection: `lib/handlers/products.js` continues to select and serialize only the explicit customer-facing fields, with no supplier quantity or supplier stock timestamp.
- Customer-facing stock status remains the existing coarse status field. No numerical quantity is rendered on the public storefront or in public API output.
- No supplier quantity was assigned to any product. The owner's 18,000-unit figure remains unassigned until the exact supplier product/variant is matched.
- GitHub Actions source validation run #129 / `48376046655`: SUCCESS.
- Preview deployment attempt for source commit `0d6a69e4fc1e0a2caa38bb8cceca16cfe4ec2150` was blocked by Vercel API deployment quota (`api-deployments-free-per-day`, HTTP 402, retry after 24 hours). No deployment or browser runtime test is claimed. Production remains unchanged.
- Follow-up: once Vercel deployment quota resets, deploy the development branch to Preview and test owner-only visibility, quantity validation, and a public `/api/products` response to confirm no exact supplier quantity is exposed. Then associate the 18,000 count with the correct supplier variant only.


## Stage: Owner-managed homepage hero and collection images — 2026-12-09

- Added a homepage media manager under Admin → Store settings. The owner can upload and replace four independent image assets: homepage hero, Home essentials collection, Lifestyle finds collection, and Personal care collection.
- Each image slot has an editable descriptive alt-text field and an owner-side preview. Upload accepts JPEG, PNG and WebP up to 5 MB, validates file signatures, and stores assets in the existing public Vercel Blob store. The public URLs are saved in the Preview database homepage_content singleton.
- Added migration `database/migrations/0009_homepage_media.sql` and applied the additive table creation and singleton initialization to Neon Preview branch `br-wandering-heart-aw72hnsu`. Production database was not changed.
- Added public read-only `/api/homepage-content` and owner-authenticated `/api/admin/homepage` routes. Admin image writes require a valid owner session; the public endpoint returns only the four image URLs and alt text. No supplier stock or other private product fields are exposed.
- Homepage hero and collection image slots now load their saved images at runtime. Existing decorative CSS artwork remains as a fallback until an image is uploaded; existing headings, collection labels, links, and responsive layout are retained.
- Source changes are on `development/storefront-build`; latest source commit is recorded in GitHub history. CI and Preview deployment/runtime validation are pending. No claim is made that the new controls are live yet.
- No images have yet been uploaded through the new owner controls. The generated concept image is not automatically assigned; the owner can upload the image they choose from the admin workspace.
- Production website and Production database remain unchanged.


### Homepage image implementation validation update — 2026-12-09

- Final source correction: homepage media API now uses an explicit allow-listed public column projection and routes public GET, owner-authenticated admin GET, and owner-authenticated image-upload POST separately. Admin GET is guarded by the owner session; all writes require owner authentication.
- GitHub Actions run #143 / `48377825432` for source commit `777e93da973acfa6aef4a5eb016d7a99abe9689a`: SUCCESS. The immediately preceding API routing correction commit `7592d501baa109e23264564a1fc471c71fad4dae` also has a successful validation run #144 / `48377902942`.
- Attempted Vercel Preview deployment for `7592d501baa109e23264564a1fc471c71fad4dae`; Vercel rejected deployment creation with HTTP 402, resource `api-deployments-free-per-day`, retry after 86400 seconds. No deployment was created, so the new admin screen and public homepage rendering have not been runtime-tested. No CLI fallback is available in the current project workspace.
- Neon Preview migration 0009 is applied and the singleton row is initialized. No Production migration or deployment was performed.
- Next step: after the Vercel deployment quota/billing restriction is resolved, deploy Preview and verify owner-only image upload, public homepage image loading, and mobile/desktop crops before Production promotion.


### Homepage media Preview runtime correction — 2026-12-09

- A fresh Preview deployment of branch HEAD `4f4834c1cd81d5db78538d7e5d747b16e93da4fd` completed successfully as deployment `dpl_3LuR39mLyDKupDXsfFviFh1ag6sW` at `[historical Preview URL omitted]`.
- Live verification confirmed the existing homepage section order and navigation remained intact, with the four configurable image elements added inside the existing hero and collection visual containers. The Store settings admin page contains the Homepage images panel and four upload slots.
- Runtime GET `/api/homepage-content` initially failed with `FUNCTION_INVOCATION_FAILED`; Vercel logs identified `Cannot find module '../../admin-products'` from `lib/handlers/homepage.js`.
- Corrected the shared helper import to `../admin-products` in commit `33b6f2593b7813c33a380cc12a8ac7cffef5478d`. GitHub Actions run lookup immediately after push had no run yet; CI is pending confirmation.
- The broken Preview deployment is not considered usable. A new Preview deployment of the import correction must be created after CI validation, then verify public API response, unauthenticated admin GET denial, authenticated admin upload, image persistence, and mobile/desktop rendering.
- No homepage image has been uploaded. Production website and Production database remain unchanged.


### Homepage media Preview redeployment and smoke-test result — 2026-12-09

- Corrected the homepage handler import from `../../admin-products` to `../admin-products` (the shared module is `lib/admin-products.js`). Source commit: `33b6f2593b7813c33a380cc12a8ac7cffef5478d`.
- GitHub Actions validation run #146 / `48394263778`: SUCCESS.
- Updated ledger commit `128e62c07fdf0593f5562009676301013fffac18` was deployed to Preview as `dpl_CpcsCHAzokn8LCYMv1quwoGai12F`, READY. Preview URL: `[historical Preview URL omitted]`.
- Runtime smoke tests passed: homepage, admin HTML, shop, product detail and cart return HTTP 200; public `GET /api/homepage-content` returns HTTP 200 with only the four public image URL/alt pairs; unauthenticated `GET /api/admin/homepage` returns HTTP 401; public `GET /api/products` returns the current published catalogue.
- Live homepage HTML contains the hero image slot and all three collection image slots. Admin HTML contains the Homepage images panel and four upload controls; its JS contains the owner-authenticated load and upload flow. The existing page sections, copy, navigation and collection links remain in place; image containers use overlay styling with existing decorative art as fallback.
- No image is assigned yet, so the existing decorative artwork remains visible until the owner uploads images. Authenticated admin read/upload and browser visual checks at mobile/desktop sizes remain untested because this verification session does not possess the owner's browser session. No claim of image-upload completion is made.
- Production domain, Production database, and Production deployment remain unchanged.


### Homepage image upload request-size hardening — 2026-12-09

- Reduced the homepage image upload limit from 5 MB to 3 MB in the server handler, owner admin validation and admin help text. This keeps the base64-encoded JSON request below the serverless function request-body ceiling with margin; the original 5 MB browser limit could exceed the platform request limit after base64 expansion.
- Source commits: `b97873bd5a607cfa4c81b4e732542da5b84e0992` (server validation), `d6705c064994b7c73ff5f8d9e66a4191be7b10f0` (admin upload validation), `8d3f6b65215d0aef9952b81214e1782a3fd0024e` (admin guidance).
- The Preview smoke-test deployment before this adjustment is READY and public read/security checks pass. This hardening is not deployed yet; run validation and deploy a fresh Preview before calling image upload operational.


### Preview redeployment quota block after upload hardening — 2026-12-09

- GitHub Actions run #151 / `48394640386` for source commit `8d3f6b65215d0aef9952b81214e1782a3fd0024e`: SUCCESS.
- Attempted a fresh Preview deployment for current branch HEAD `ee2ce7136fd59a4016d9c2ae4b37044c7efdc10a` after the 3 MB upload hardening. Vercel rejected it with HTTP 402 `payment_required`, resource `api-deployments-free-per-day`, retry after 86400 seconds. No deployment was created for this latest source commit.
- The last successful Preview deployment remains `dpl_CpcsCHAzokn8LCYMv1quwoGai12F` / `[historical Preview URL omitted]`, running commit `128e62c07fdf0593f5562009676301013fffac18`. Public homepage API and unauthenticated admin-denial smoke tests passed on that deployment. It predates the 3 MB upload-limit adjustment.
- No CLI deployment fallback is available in this workspace. Billing/plan settings were not changed. Production remains untouched.


### Custom domain Cloudflare/Vercel connection investigation — 2026-12-09

- Confirmed Cloudflare zone `shopnexsora.store` is already active in the connected Cloudflare account; assigned authoritative nameservers are `laura.ns.cloudflare.com` and `matias.ns.cloudflare.com`. No nameserver changes were required.
- Existing Cloudflare website DNS is DNS-only: apex A `76.76.21.21`, `www` CNAME to apex. Existing Cloudflare MX, SPF, DKIM and Google verification TXT records were preserved. SSL mode is `Full` with active certificate status.
- Public domain currently returns an older NEXORA-APPAREL storefront, not the new NEXSORA storefront.
- Added `shopnexsora.store` to Vercel project `nexsora-storefront` (project `prj_8eGjTuUfOBQ91s7Czl5IaSOlTGq8`), but Vercel reports `verified=false` and requires TXT `_vercel.shopnexsora.store = vc-domain-verify=shopnexsora.store,21657472573fce641b97`.
- Created the required TXT record in Cloudflare (record ID `3beec4f35653423cb8d938c09ae84908`).
- Vercel verification returned `existing_project_domain`: the domain is already attached to a different Vercel project/account. The connected Vercel team exposes only the new project and cannot inspect/remove the other assignment. No DNS records were changed except adding the verification TXT; no email records, nameservers, or production deployment were changed.
- Next requirement: release/remove `shopnexsora.store` from its previous Vercel project/account (or obtain a Vercel domain move approval/token), then retry verification for the new project. After apex verifies, attach `www.shopnexsora.store` as a 308 redirect to the apex. Keep website records DNS-only during Vercel verification; do not orange-cloud proxy until origin certificate/domain checks pass.
- Current working new-store Preview remains `[historical Preview URL omitted]`. The custom domain has not been switched successfully.


### Vercel-generated domain connectivity diagnosis — 2026-12-09

- Confirmed the Vercel project `nexsora-storefront` is accessible and its latest development-branch deployment `dpl_B1yGqshrJF6XpWn8z1zpPUYF1zWs` is READY at `[historical Preview URL omitted]` (commit `d7b02b5bd5edeb13d265d511e9c1bd6e54aaf58d`).
- Direct Vercel fetch of that latest Preview URL returned HTTP 200 and served the current storefront HTML.
- The project’s stable Vercel hostname `https://nexsora-storefront.vercel.app` also returned HTTP 200, but its served HTML is an older placeholder/coming-soon page, not the current storefront. The project currently reports `live=false`; the latest development deployment has `target=null` (Preview), so it has not been promoted to the stable Production hostname.
- No domain assignment, production deployment, branch setting, DNS record, payment configuration, or database setting was changed during this diagnosis.
- Next: keep the latest Preview URL as the current working review link. Before moving the stable `nexsora-storefront.vercel.app` hostname to the current storefront, confirm the intended production promotion and complete the outstanding production release gates; do not change unrelated custom-domain records.


### Preview-versus-Production release audit — 2026-12-09

- Read-only Vercel audit confirms latest Preview deployment `dpl_B1yGqshrJF6XpWn8z1zpPUYF1zWs` is READY at `[historical Preview URL omitted]`, commit `d7b02b5bd5edeb13d265d511e9c1bd6e54aaf58d`. Project reports `live=false`; latest development deployment has no Production target. Latest Production-targeted deployment remains the original `main` commit `8d93508c20dd87a1a643206d1c9c55ea727e22df`.
- Latest Preview homepage fetch returned HTTP 200. Fetch of the version-specific Production deployment hostname returned HTTP 404 / `NOT_FOUND`; this does not justify changing aliases or domains during the audit.
- Read-only Neon comparison: Preview has 14 public tables; Production has 13. Preview alone has `homepage_content`. Preview `products` also has private `supplier_stock_quantity` and `supplier_stock_checked_at` columns, absent in Production.
- Row counts: Preview has 1 admin user, 1 product, 2 policy rows and 0 orders. Production has 0 admin users, 0 products, 0 policy rows and 0 orders. Preview owner setup and product/policy records have not been copied to Production.
- Vercel environment-variable inventory was reviewed without decrypting secrets. Blob token is configured for Preview, Production and Development. Database integration variables are scoped to Preview and Production; Paystack keys are configured only for Production. Encrypted values were not inspected or copied, and this audit does not claim their runtime validity. GA4 measurement ID is Production-scoped.
- Release decision: NO-GO for Production promotion. Required before launch: apply and verify additive migrations 0008 and 0009 on Production through a controlled migration process; establish Production owner account using a one-time setup flow and remove its setup token; separately seed/import only approved catalogue and policy data after owner review; verify Production environment integration values without exposing secrets; then run runtime checks against a Production candidate before alias promotion. Do not copy Preview user credentials or private data blindly.
- No application source, database, environment variables, domains, DNS, payment settings, or deployment aliases were changed by this audit. No Production migration or deployment was run.


## Stage: Homepage image removal controls

Updated: 2026-12-09

- Added an owner-only Remove saved image action for each of the four homepage image slots (hero, home essentials, lifestyle finds, personal care).
- Removal clears the matching database URL and alt text so the storefront immediately falls back to its original built-in artwork.
- The handler attempts to delete the corresponding Vercel Blob object after clearing the public reference; Blob cleanup failure does not restore the image to the storefront.
- Removal is protected by the existing owner session and same-origin write checks, and each removal is recorded in the audit log.
- The admin asks for confirmation before removal and hides the action when no saved image exists.
- Source changes are on the development branch. Preview deployment and authenticated end-to-end removal remain pending.


### Homepage image removal request compatibility fix — 2026-12-09

- Investigated the admin message `Could not remove this image`. The removal request was using a JSON body with HTTP DELETE; switched the admin client to the already-supported authenticated POST route with an explicit `action: remove` operation.
- The homepage handler now accepts that POST action and reuses the same owner authentication, same-origin protection, database clearing, audit record, and best-effort Blob cleanup path. Existing image uploads remain unchanged.
- Commits: handler `9466f3e9fcaa1d7b2c3648bf21c2f7db75aad281`; admin client `2206892133eb53d95f6394acad60bc55a01bace4`.
- Pending: Preview deployment and authenticated browser verification. Production untouched.


## 2026-12-09 — Homepage image removal database constraint fix
- Root cause confirmed from Preview Neon schema: `homepage_content.hero_image_alt`, `home_collection_image_alt`, `lifestyle_collection_image_alt`, and `care_collection_image_alt` are all `NOT NULL`.
- The removal handler previously set the selected image URL and its alt-text column to `NULL` in the same UPDATE. PostgreSQL rejected the UPDATE, which the handler masked as `homepage_content_unavailable`; the admin UI then displayed its generic “Could not remove this image” message.
- Fixed `lib/handlers/homepage.js` to clear only the image URL and restore the corresponding default alt text for each of the four slots.
- Source commit: `0fc7b4be79a4e6efc19aa34857f301a2b6ddb130`.
- Existing authenticated POST removal route, same-origin validation, audit event and best-effort Blob cleanup remain unchanged.
- Preview deployment and end-to-end authenticated deletion verification pending. Production remains untouched.


### Deployment verification — homepage image removal fix
- Preview deployment `dpl_6U6TBB8rPyU11JR2WmJ3yCHaHrWH` reached `READY` on 2026-12-09.
- Deployed commit: `4137021982710284a0df41ee221cd2cfc3fde8d1` (includes handler fix `0fc7b4be79a4e6efc19aa34857f301a2b6ddb130`).
- Build completed; public homepage-content API returned HTTP 200 and retained the existing hero image plus default non-null alt text values.
- Deployed admin JavaScript confirms authenticated POST removal request remains wired.
- End-to-end deletion through an owner-authenticated browser session remains unverified; no image has been deleted during verification. Production remains untouched.


### Owner-confirmed homepage image removal — 2026-12-10

- Owner confirmed that the saved homepage image was successfully removed through the Admin interface on the deployed Preview.
- This completes the previously outstanding authenticated end-to-end removal verification for the deployed fix in `4137021982710284a0df41ee221cd2cfc3fde8d1`.
- The removal control is now confirmed operational for the tested image slot. Other slots are covered by the same handler logic but were not individually tested in this confirmation.
- Production remains untouched; this verification applies to Preview only.


## Stage: NEXSORA supplier research — retained sourcing links (2026-12-10)

- Owner instruction: retain all supplier listing links from the ten-product research for future manual fulfilment when a customer places an order.
- These are sourcing references only. No product has been imported, added, published, or ordered. Recheck the exact variant, live price, stock, destination shipping, supplier rating/reviews, and delivery estimate at order time; listings and tracked redirect URLs can change.
- US and UK supplier links from the research report:

| Product | US supplier reference | UK supplier reference |
|---|---|---|
| Motion-sensor cabinet light | https://s.click.aliexpress.com/e/_c4ljJSO5 | https://s.click.aliexpress.com/e/_c4XO5qDL |
| Mini rechargeable food chopper | https://s.click.aliexpress.com/e/_c2RPGGRJ | https://s.click.aliexpress.com/e/_c32VgQ7B |
| Heatless satin curler | https://s.click.aliexpress.com/e/_c30pXlhn | https://s.click.aliexpress.com/e/_c3qsSUbR |
| Rechargeable fabric shaver | https://s.click.aliexpress.com/e/_c4OC23Px | https://s.click.aliexpress.com/e/_c3fQm5Ah |
| Silicone faucet splash mat | https://s.click.aliexpress.com/e/_c4tJaoiN | https://s.click.aliexpress.com/e/_c4KXHjWh |
| Digital kitchen scale | https://s.click.aliexpress.com/e/_c3PH2RB7 | https://s.click.aliexpress.com/e/_c3rEZHXx |
| Foldable laundry hamper | https://s.click.aliexpress.com/e/_c392Qpgd | https://s.click.aliexpress.com/e/_c33JYEVF |
| Olive oil sprayer | https://s.click.aliexpress.com/e/_c3s1w7kV | https://s.click.aliexpress.com/e/_c4oYelOp |
| Electric makeup brush cleaner | https://www.cjdropshipping.com/product/electric-makeup-brush-cleaner-ubs-charging-p-1400740131811495936.html?token=0b14b590-0a3b-4232-81e5-b793bb040fc2 | https://www.aliexpress.com/item/1005007169744588.html |
| Two-tier under-sink organiser | https://www.cjdropshipping.com/product/dual-sliding-cabinet-under-sink-organizer-p-1571735353147535360.html?token=0b14b590-0a3b-4232-81e5-b793bb040fc2 | No confirmed UK-warehouse offer |

- Additional refreshed alternatives identified during the follow-up supplier search:
  - Cabinet light: https://s.click.aliexpress.com/e/_c4ljJSO5 (US); https://s.click.aliexpress.com/e/_c4XO5qDL (UK).
  - Food chopper higher-rated alternative: https://s.click.aliexpress.com/e/_c3kKVjGN (US).
  - Faucet mat alternative: https://s.click.aliexpress.com/e/_c3lhCviZ (US); https://s.click.aliexpress.com/e/_c3p6ApJj (UK).
  - Kitchen scale alternative: https://s.click.aliexpress.com/e/_c4lUQIMD (US); https://s.click.aliexpress.com/e/_c40xL8S5 (UK).
  - Laundry hamper alternative: https://s.click.aliexpress.com/e/_c4obpmlj (US); https://s.click.aliexpress.com/e/_c3CyJFgV (UK).
  - Oil sprayer alternative: https://s.click.aliexpress.com/e/_c3peIM69 (US); https://s.click.aliexpress.com/e/_c4DIGWzL (UK).
  - Brush cleaner alternative: https://s.click.aliexpress.com/e/_c32OlcrP (US AliExpress).
- DSers compatibility is not individually certified for every listing. AliExpress offers should be checked by importing the exact product URL into DSers at fulfilment time. CJdropshipping offers require their own supplier workflow and are not assumed to be DSers-compatible.
- This register is a retained research reference, not a promise that every supplier will still carry the same variant or ship to every destination.


## Stage: NEXSORA international customer policy drafts — 2026-12-10

- Owner confirmed the storefront business name is **NEXSORA**; no business address is to be published.
- Owner confirmed customers must contact NEXSORA before returning an item. NEXSORA will provide the applicable return destination and instructions; for approved returns NEXSORA covers/arranges return shipping. No fixed warehouse address is published.
- Intended customer markets: United States, Europe, Australia, Africa and other countries worldwide, subject to actual item- and destination-level shipping availability.
- Created `docs/policies/NEXSORA-POLICY-DRAFTS.md` in the development branch, commit `f927209907b0e930999d75e3153bce8713a6082d`.
- Draft covers shipping/delivery, returns/refunds, privacy, terms of service, and contact/support. It avoids fabricated business address, fixed return address, universal delivery promises, unverified checkout currency/settlement claims, and an invented governing-law clause.
- Returns draft includes the current 30-day customer-service enquiry target, expressly without limiting mandatory statutory rights. Return postage is covered by NEXSORA for approved returns; customers must contact NEXSORA before dispatching a return.
- Publication is **not complete**. The existing Preview database still has the shipping policy published with an unverified 1–7 day post-dispatch estimate and the returns policy saved as a draft. Privacy, terms and contact policy records are absent. No database policy records were changed by this drafting step.
- Before publication, verify destination shipping availability/fees/estimates, customs/tax handling, support channels, warehouse return workflow, live cookies/analytics/data processors, privacy retention/security procedures, payment provider/currency behaviour, and applicable legal operator/jurisdiction requirements.
- Production database, production deployment, checkout and domains were not changed.


### Owner policy wording update — 2026-12-10

- Owner instruction: advertise **free delivery** because the expected delivery cost will be included in product prices. Customer-facing policy now states no separate delivery fee is charged, subject to the product being deliverable to the destination. Import duties, taxes or customs-clearance charges remain separate where applicable and must be disclosed as required by law.
- Owner instruction: customers must contact NEXSORA for return procedures before sending anything back. The policy now explicitly requires contacting NEXSORA first and waiting for the correct return instructions and destination. Existing commitment remains that NEXSORA arranges/covers return shipping for approved returns.
- Updated policy draft commit: `4c65ab8193bbfae082a6ff474103ea50e6ef40c5`.
- These are draft-document changes only. No Preview or Production policy records were updated or published; legal and operational publication checks remain outstanding.


### Free-delivery wording correction — 2026-12-10

- Owner clarified that the public policy must say only **free delivery**; it must not explain that delivery costs are included in product prices.
- Updated the shipping policy to state: NEXSORA offers free delivery and customers will not be charged a separate delivery fee at checkout. The separate explanation about delivery costs being built into product prices was removed.
- Owner confirmed the Returns & Refunds policy wording is acceptable; the contact-first procedure and NEXSORA-covered return shipping for approved returns remain unchanged.
- Policy draft correction commit: `5b3d1dc5444f24b6dd0dc26990298cb2cc8ded80`.
- Draft only; no policy records were published or changed in Preview or Production.


### Professional policy copy revision — 2026-12-10

- Reworked all five NEXSORA customer policy drafts for a consistent, professional storefront voice and clearer structure: Shipping & Delivery, Returns & Refunds, Privacy Notice, Terms of Service, and Contact & Customer Support.
- Preserved the owner's approved wording and commitments: free delivery (without explaining product-price cost allocation); customers contact NEXSORA before returning anything; NEXSORA supplies the return procedure/destination and arranges or covers reasonable return shipping for approved returns.
- Kept destination restrictions, delivery estimates as estimates, possible customs charges, statutory consumer rights and payment-currency caveats explicit. Removed informal/internal phrasing from customer-facing sections.
- Moved operational/legal verification items into a clearly marked internal publication checklist, not intended for customer-facing policy pages.
- Updated draft commit: `fcceeb2bcbc03e5088150f8d2f37f802b779ee47`.
- These remain working drafts. No Preview or Production policy records have been changed or published. Verify actual website technologies, support channels, fulfilment procedures and legal disclosures before publication.


### NEXSORA policy publication — Preview only — 2026-12-10

- Owner explicitly approved publication after reviewing the policy copy.
- Published all five customer-facing policy records in Neon Preview branch `br-wandering-heart-aw72hnsu` (project `purple-band-73189338`, database `neondb`): shipping, returns, privacy, terms and contact. All five records now have `is_published=true`.
- Used the existing Trust Centre policy schema and owner admin identity; added audit event `store_policies_published` with environment metadata `preview`.
- Verified Preview public endpoint `/api/policies` returns HTTP 200 and all five published records. Verified Preview `/policies/` page returns HTTP 200 and loads the public policy script.
- Preview deployment URL: `[historical Preview URL omitted]`.
- Production database/deployment was not changed. Preview is marked noindex and is not the public production storefront. Production still requires its own readiness gates and a separately approved deployment/data operation.
- The internal publication checklist was not copied into customer-facing policy bodies.


### Customer FAQ rewrite — 2026-12-10

- Reworked `faq/index.html` around the questions customers are most likely to ask before and after ordering: product fit/details, stock, displayed currency, checkout/payment status, order changes, free delivery, international destination limits, delivery estimates, tracking, customs charges, late/lost parcels, damaged or incorrect items, return procedure/costs, refund timing, privacy and support.
- Answers are aligned with the currently published Preview policies and known store state. In particular: checkout/payment methods are not yet active; USD is the display currency and is not a promise of USD charging/settlement; free delivery applies where the product can be shipped to the destination; delivery estimates are not guarantees; customers must contact NEXSORA before returns; NEXSORA arranges/covers reasonable return shipping for approved returns; the 30-day request period does not override statutory rights.
- Added direct links to the policies, support email and WhatsApp; clarified account/payment safety (never share PINs, passwords or one-time codes).
- Updated FAQ file commit: `d1fed400aff30a1f34ad1abfea640b84a3328749`.
- Source change is on `development/storefront-build`. No Production deployment, DNS, payment configuration, checkout, product catalogue or database records were changed. Preview deployment verification remains outstanding.


## Stage: optional product variants with live pricing — 2026-12-10

- Owner instruction: continue implementation of optional product variants. Variants are not required when adding a product; existing single-price products retain their current workflow.
- Added migration `database/migrations/0010_optional_product_variants.sql`: `products.variants` JSONB array with an empty-array default, plus nullable order-item variant ID/label/SKU snapshots. Applied the additive migration only to Neon Preview branch `br-wandering-heart-aw72hnsu` (project `purple-band-73189338`, database `neondb`). Verified all four schema additions are present. Production schema was not changed.
- Admin product editor now has an unchecked-by-default “This product has variants (optional)” switch. When enabled, owner can add/remove selectable option rows with label, USD price, optional compare-at price, stock status and optional supplier variant SKU. When disabled, the saved variants array is empty. Server validates every option and stores prices as integer cents.
- Public catalogue API returns variant records and lists the lowest variant price for products with options. Storefront collection cards route variant products to the product page instead of adding an unselected option. Product page selector updates price, compare-at price and availability immediately; Add to Bag stores the selected variant ID.
- Cart persistence now keys lines by product plus variant, keeps different variants separate, supports variant-specific quantity/removal, displays the selected option and uses catalogue-sourced prices. Client-supplied cart prices are ignored. Unavailable lines remain visible but are excluded from subtotal; deleted variant IDs cannot be priced.
- Added variant snapshots to order-item schema and exposed snapshot fields in owner order data. DSers product export now emits each variant with its label and supplier SKU; order export carries supplier variant SKU and variant label in the memo. No order-creation endpoint currently exists; checkout remains disabled, so no payment/order flow was enabled or represented as tested.
- Added `tests/cart-variants.test.js` with six tests for separate variant lines, normalization, authoritative pricing, legacy products, removed/unavailable variants and quantity/removal behaviour.
- CI run `48446593921` on commit `3763610ffeaa6ebb50c8f25cb125f006733c7fc2` passed server syntax, browser syntax and relative imports but failed the new cart tests because unavailable variants were initially rejected rather than retained for display. Corrected this in commit `702f57c1701e4abb9ad299038b1e7d5e86e47765`; corrected CI run `48446807938` on commit `76342330d9dbdd4e6767a54f80e2f5c45a35be96` completed successfully: 9/9 tests passed; server syntax, browser syntax and relative-import validation all passed.
- Source changes are confined to `development/storefront-build` and Preview database schema. No researched products were imported or published; no Production database/deployment, custom domain/DNS, payment settings or checkout activation was changed.
- Preview deployment and browser-level end-to-end verification remain pending. Do not claim the feature is live until a deployment using the final source commit is READY and public API/admin/product/cart behaviour is checked.


### Variant feature deployment gate — 2026-12-10

- Final source commit at validation: `7f0a76351ba0778814994cf1ed9908163d30f9ec`.
- GitHub Actions run `48446897321` completed successfully. The run inherited the validated code from `76342330d9dbdd4e6767a54f80e2f5c45a35be96`; all 9/9 tests passed, including six variant-cart tests and three DSers CSV tests. Server syntax, browser module syntax and relative-import checks passed.
- Preview DB migration was applied only on `br-wandering-heart-aw72hnsu`; information_schema confirms `products.variants` (jsonb, NOT NULL) and all three nullable `order_items` variant snapshot columns.
- Attempted to create a Preview deployment for final commit `7f0a76351ba0778814994cf1ed9908163d30f9ec`. Vercel rejected the deployment request with HTTP 402, resource `api-deployments-free-per-day`, limit exceeded (>100 deployments/day), retry-after 86,400 seconds. No deployment was created by this attempt.
- Last verified Preview deployment still points to older commit `b0224b4162f75e4f1475532ea2f670c0bbb9cef8`; therefore it does not contain the full variants implementation. Feature is committed and CI-tested but not yet live/verified in Preview UI.
- No workaround was used to bypass the Vercel rate limit. Wait for the quota window to reset or have the account/team resolve the limit, then deploy the exact latest development branch commit and complete API/admin/product/cart browser checks. Production remains untouched.


### Final variant editor polish and validation — 2026-12-10

- Clarified the optional row field as **Supplier variant SKU** and corrected the admin input typography.
- Final code commit: `96121a4a50ac403f2fa4507354130c80d8cc850a`.
- GitHub Actions run `48447050407` completed successfully on that exact commit: syntax checks passed and 9/9 tests passed (6 variant-cart, 3 DSers CSV).
- Vercel Preview deployment remains blocked by the recorded 24-hour API deployment quota. The final code is not yet present in the currently deployed Preview URL; no production deployment was attempted.


### Storefront consistency audit — FAQ runtime defect correction (2026-12-11)

- Continued the storefront-wide header/footer/navigation audit from the existing `development/storefront-build` branch. No shared-layout refactor was introduced; existing static HTML rendering and the monolithic application architecture were preserved.
- Identified a concrete FAQ-page runtime defect: a trailing inline script unconditionally accessed `document.querySelector("#year").textContent`, but the FAQ page has no `#year` element. This raised a TypeError after page parsing. Removed only that invalid script; no visible FAQ content or navigation was changed.
- Fix commit: `5bb715fdbb5bb66ac1a18f5f4cb90be91fd4c592` (`faq/index.html`).
- GitHub Actions validation run `48707442011` completed successfully (workflow conclusion: success).
- Vercel Preview deployment `dpl_8NsQSSFQDZjJ6PZNmq8wjdFv6nrr` reached `READY` for the exact fix commit. Preview URL: `[historical Preview URL omitted]`.
- No Production deployment, database, checkout, authentication, Store Manager, or domain settings were changed.
- Outstanding audit item: support/footer email references still use `hello@shopnexsora.store`, which the owner has identified as unrelated to this project. No replacement was invented or published. Confirm a project-owned support email before changing those references.
- Next: complete runtime checks for the current Preview's homepage, shop, product, cart, FAQ and policies routes; audit page-specific mobile navigation and broken internal destinations. Keep Production untouched.


### Storefront-wide mobile navigation consistency — 2026-12-11

- Consolidated mobile navigation into the shared browser module `src/navigation.js`. The homepage and all other customer-facing pages now use the same accessible open/close controller, update `aria-expanded` and the button label, and close the menu after a link is selected.
- Added a working mobile menu to the Shop, Product, Cart, FAQ and Policies pages. The Shop page previously displayed a menu button with no connected menu/controller; the other pages hid desktop navigation on mobile without a replacement menu.
- Removed the duplicate Shop and homepage menu-toggle implementations in favour of the shared module. Existing page-specific navigation destinations and desktop navigation remain intact. No checkout, Store Manager, authentication, database or Production changes.
- Implementation commits on `development/storefront-build`: shared module `96bb2d30dedac9124064ac5cbf68af78dc226b20`; Product `40155282fde6a156f85facb98eac6801bef263d7`; Cart `394313aab6b6d78b893157eba69cbbd580927cf3`; FAQ `2ed10f63d9b6062310ef9f9a5adc185c3e7e86c2`; Policies `7e3e741b72e9a00f7fb5e442823c9e1479660055`; Shop markup/controller `28ad96ee80f7f15e5341bf6adf83dcde5a051986`, `a484affae11efcd32fdada40f42f195fae7f0f3a`, `d8dc96640facef835ef2a0601a6ffdcb4894b317`, `0a40829f5eb774dde1e35b6a9d0d323de5549394`; homepage migration `f2b59d68565b6f5f2f65848e714963356bf060ec`, `5c68702b367622f7dada12ab72676d7b6f7f95ca`.
- GitHub Actions run `48707598164` for final source commit `5c68702b367622f7dada12ab72676d7b6f7f95ca`: all seven validation steps completed successfully (server syntax, browser module syntax, relative imports, and unit tests). The run status was still finalizing when recorded; confirm terminal conclusion before marking the workflow fully passed.
- Vercel has produced Preview deployments for intermediate commits, but the latest recorded READY deployment at this checkpoint is still commit `0a40829f5eb774dde1e35b6a9d0d323de5549394`. The homepage migration at `5c68702b367622f7dada12ab72676d7b6f7f95ca` is committed and CI-validated but its exact Preview deployment is not yet confirmed. Do not use an intermediate Preview as proof of the full mobile-navigation change.
- Outstanding: run final deployment for the latest branch head after validation, verify all six customer-facing routes and mobile menu behaviour in a browser, and obtain the owner-approved project support email before replacing any `hello@shopnexsora.store` references.


### Final storefront validation and Preview deployment gate — 2026-12-11

- GitHub Actions run `48707598164` completed with conclusion `success` on source commit `5c68702b367622f7dada12ab72676d7b6f7f95ca`. All seven workflow steps passed, including server syntax, browser module syntax, relative CommonJS imports and unit tests.
- The full customer-facing mobile navigation implementation is committed on `development/storefront-build`; the final navigation source commit is `5c68702b367622f7dada12ab72676d7b6f7f95ca`. The ledger-only follow-up commit is `f56a73203655a95039eb46150f7191b08ab6228c`.
- Manual Vercel Preview deployment was attempted for the exact ledger commit with the existing project and GitHub connection. Vercel rejected the request with HTTP 402, resource `api-deployments-free-per-day`, because the free daily API deployment quota exceeded 100; retry window reported as 86,400 seconds. No deployment was created by this attempt, and no quota/billing/security setting was changed.
- The latest verified READY deployment available at this checkpoint is still an intermediate commit and must not be treated as containing the complete shared navigation. The latest full navigation source remains committed and CI-validated but not yet deployed as one complete Preview build.
- No Production deployment, domain/DNS change, payment configuration, checkout activation, database write, Store Manager or authentication change was made.
- Next: after the Vercel deployment quota resets or the account/team resolves the quota, deploy the latest branch head as Preview and browser-test the home, shop, product, cart, FAQ and policies pages at desktop and mobile widths. Separately obtain the owner-approved project support email before changing the unrelated `hello@shopnexsora.store` references.


## Current Preview access links — authoritative

Use only these active Preview links:
- Storefront: https://nexsora-storefront-99aw32dpb-nexora-apparel.vercel.app/
- Existing Store Manager: https://nexsora-storefront-99aw32dpb-nexora-apparel.vercel.app/admin/
- Latest READY deployment ID: `dpl_9Ku9JGjEwAufXYXxWKF1CE4LGJET`
- Deployed commit: `0a40829f5eb774dde1e35b6a9d0d323de5549394` on `development/storefront-build`.

These URLs point to the same existing Preview deployment. The Store Manager remains the existing application and login; no duplicate manager was created. This deployment is an intermediate build and does not yet include the complete latest mobile-navigation source. Do not treat historical deployment records as active links. Production has not been changed.


---

## 2026-12-11 — Production release reconciliation audit

- Owner confirmed the intended release outcome: after implementation and verification are complete, deploy the completed NEXSORA storefront to the existing custom domain `https://shopnexsora.store`.
- Domain `shopnexsora.store` remains attached and verified on Vercel project `nexsora-storefront`; Cloudflare apex A record and `www` CNAME route to Vercel. No DNS records were changed during this audit.
- Production is still serving the initial repository scaffold because the latest Production deployment is built from GitHub `main`, commit `8d93508c20dd87a1a643206d1c9c55ea727e22df` (`chore: initialize NEXSORA storefront repository`).
- Current development branch head at audit: `19f761f4a46ae3eb629ae53949db64b97e8f4552`.
- Checkout PR #2 (`feat/flutterwave-checkout-foundation`, head `6c8f90380a25165efc773255233b30eb5c79bf9d`) is open/draft and diverged from development: 162 commits ahead, 18 behind; GitHub reports non-mergeable. Do not merge as-is.
- Email PR #3 (`feat/resend-transactional-email`, head `a8f3c86c7ad651435a05db6b6800d0eb17471593`) is open/draft, based on the checkout feature branch, not development. It is 190 commits ahead and 18 behind development; its current base relationship is mergeable, but it is not a safe direct Production release branch.
- GitHub Actions validation succeeded on development commit `19f761f4a46ae3eb629ae53949db64b97e8f4552` (run `48708456094`), checkout commit `6c8f90380a25165efc773255233b30eb5c79bf9d` (run `48717988629`), and email commit `a8f3c86c7ad651435a05db6b6800d0eb17471593` (run `48746674397`). These are branch-level validations, not an integrated merge test.
- Vercel commit statuses for these source commits report the deployment rate-limit failure target `upgradeToPro=build-rate-limit`; no Production deployment was attempted.
- Next: reconcile the feature histories onto a fresh integration branch based on the latest development head, preserve all 18 development-only commits and the existing Store Manager/monolith, resolve file-level conflicts, run the full integrated test suite, and record exact CI evidence before Production release.
- Release safeguards remain: do not merge PRs or deploy Production without explicit authorization; keep `NEXSORA_EMAIL_ENABLED=false`; do not send customer/test email; keep checkout release gates closed until provider/policy E2E requirements pass.


### Integrated release reconciliation — 2026-12-11

- Reconciled checkout/payment and customer tracking work onto `integration/release-reconciliation`, based on the current `development/storefront-build` snapshot. Existing development-only storefront/mobile-navigation work was preserved; page-level changes were applied as targeted patches rather than replacing full page files.
- The existing monolithic dispatcher remains authoritative at `api/index.js`. Registered routes include checkout, checkout status, order tracking, payment return, Paystack/Flutterwave webhooks, and the protected email retry worker.
- Integrated current provider adapters, checkout orchestration/repository, pricing/customer validation, checkout policy, payment reconciliation, customer order tracking, order reporting and the current fail-closed Resend email implementation.
- Updated the existing Store Manager Orders view with date filtering, pagination, order value/status metrics and fulfilment exception reporting. Removed the duplicate Store settings markup; the existing authentication/login and manager route were retained.
- Supplier references remain optional. Fulfilment exceptions are based on missing shipment tracking data or missing delivery timestamps, not missing supplier references.
- Customer tracking route and stylesheet are present at `/track-order/`; tracking backend is `POST /api/order-tracking`. Tracking links were added to the existing storefront pages.
- Updated `.github/workflows/validate-storefront.yml`: added the integration branch to push validation and corrected the relative CommonJS import regular expression so the scan checks actual `require(...)` statements.
- An initial integration CI run `48750083549` (run #439) exposed duplicated payment-event handler content from an overlapping patch. Replaced that file with the complete validated checkout-plus-email handler from the feature branch; no duplicate declaration remains.
- Final integration CI run `48750262859` (run #444), head `c1b69de2f100e216879f5f0521af85ccb61a9f5c`: all seven workflow steps passed, including server syntax, browser module syntax, relative import validation, and the full test suite. Test summary: **72 passed, 0 failed**.
- Draft integration PR #4 was created and then marked ready for review to trigger pull-request CI. It is open and GitHub currently reports it mergeable; it has not been merged. PR: https://github.com/Nexora-Apparel/nexsora-storefront/pull/4
- Latest CI-verified integration head before this ledger update: `c1b69de2f100e216879f5f0521af85ccb61a9f5c`.
- Payment activation remains fail-closed; no provider credentials were configured, no live or sandbox payment was initiated, and no order can be accepted until the existing release gates and provider sandbox E2E checks pass.
- Transactional email remains fail-closed. `NEXSORA_EMAIL_ENABLED=false`; no test or customer email was sent. The retry worker and outbox are present but are not considered operationally verified until the final Preview deployment and protected scheduler invocation are checked.
- No Production database migration, Production deployment, DNS change, billing change, or Vercel plan/security change was made.

### Current Preview deployment blocker — 2026-12-11

- Requested a Preview deployment of the CI-verified integration head `c1b69de2f100e216879f5f0521af85ccb61a9f5c` to project `nexsora-storefront`.
- Vercel rejected the deployment with HTTP 402 `api-deployments-free-per-day`, retry window 86,400 seconds. No quota bypass, plan upgrade, billing change, or alternative deployment target was attempted.
- A READY deployment exists for the integration branch at `https://nexsora-storefront-2jj17la5y-nexora-apparel.vercel.app`, but it was built from earlier commit `890aeb21f10c6eb02a3725cc8c2f6d63b383794d` (workflow-only branch commit) and is **not** the current integrated storefront. Do not give it to the owner as the updated store URL.
- Latest fully integrated code is committed and CI-verified in GitHub, but a fresh Preview URL cannot be produced until Vercel's deployment quota resets. Production remains on the old scaffold and was intentionally not changed.
- Next: after the quota window resets, deploy the latest `integration/release-reconciliation` head to Preview, run live HTTP/browser smoke tests for homepage, Shop, Product, Cart, Store Manager, tracking and API gates, then update this ledger with the exact READY deployment URL and verification results. Production promotion remains the later release step.


### Fresh integrated Preview redeployment — 2026-12-11

- Retried deployment against the exact integrated source commit `5ed662af673d4441e0c4a2a008cde5bcec315b60` on `integration/release-reconciliation`, project `prj_8eGjTuUfOBQ91s7Czl5IaSOlTGq8`.
- Vercel accepted the request; deployment `dpl_YG7fhaXUCrMCQBGE1AYt3xAtAzSc` reached **READY**.
- Verified Preview URL: https://nexsora-storefront-dgaays5o8-nexora-apparel.vercel.app/
- HTTP smoke checks returned 200 for homepage, Shop, Product, Cart, existing Store Manager and order-tracking pages.
- API guard checks: `GET /api/order-tracking` returned expected 405 (route is POST-only); unauthenticated `GET /api/email-retries` returned expected 401. No customer records, payments or email sends were created.
- Checkout remains fail-closed and `NEXSORA_EMAIL_ENABLED=false`. Production domain, DNS, Production database, billing and Vercel plan/security settings were not changed.
- Browser interaction tests, authenticated Store Manager login, checkout sandbox E2E, protected email retry execution and Production release checks remain outstanding. This READY Preview is the current updated storefront link for review; it is not the Production domain.


## Stage: Integration Preview database reconciliation — 2026-12-11

- Audited READY Preview deployment `dpl_J7JpRJhGNujVWGaDArLkncZTudva` (`df6cc836b758d6425048ed942f1a84e849b8be66`). Static routes returned HTTP 200, but the live product and homepage-content APIs initially returned HTTP 503.
- Root cause: Vercel-created Neon branch `br-empty-glitter-awejm12e` (`preview/integration/release-reconciliation`) was forked from the empty Neon main branch, while the development Preview branch `br-wandering-heart-aw72hnsu` contained the existing Store Manager account, product catalogue, policies and homepage media.
- Applied additive Preview-only schema reconciliation to `br-empty-glitter-awejm12e`: homepage media table, optional product variants, supplier inventory and fulfilment metadata, optional image-rights source, dual-provider payment schema, checkout attempt limits, customer phone and transactional email outbox. No Production/main branch migrations were run.
- Copied public catalogue records, product images, published policies and homepage media settings from the development Preview branch. Result: 3 product records, 9 product images, 5 policy records and 1 homepage-content row copied.
- Product publication safety: source records lacked supplier, shipping and image-rights verification timestamps. They were imported as drafts rather than bypassing the target database publication constraint. No products are currently publicly published on the integration Preview.
- Live verification after migration: `GET /api/products` returned HTTP 200 (empty published catalogue); `GET /api/homepage-content` returned HTTP 200 with the existing collection media URLs; `GET /api/policies` returned HTTP 200; checkout status remains fail-closed (both providers disabled); `GET /api/email-retries` without authorization returned HTTP 401 as expected.
- **Outstanding Preview data-binding blocker:** integration Preview branch still has zero `admin_users`; the development Preview branch has the existing owner account. No new Store Manager account was created and no password credential was copied. Do not claim existing manager login is available on this Preview until the Preview database is correctly bound to the existing manager data or the owner approves a secure account migration.
- Production domain, Production database, DNS, billing and email activation were not changed. Checkout and email remain disabled.


### Integration Preview database binding — resolved 2026-12-11

- Preserved the original empty integration Preview branch as `preview/integration/release-reconciliation-empty-backup-20261211` (`br-empty-glitter-awejm12e`); it was not deleted.
- Created replacement branch `preview/integration/release-reconciliation` (`br-orange-breeze-awq3191t`) from the populated development Preview branch `br-wandering-heart-aw72hnsu`. This preserves the existing owner account, catalogue, policies and homepage media without creating a second Store Manager account or copying password credentials.
- Applied only the missing additive integration migration pieces on the replacement Preview branch: `orders.customer_phone` and `order_email_notifications` plus retry index. Existing payment-attempt and checkout-limit tables were already present on the development branch snapshot.
- Replacement Preview branch read-only audit: 1 existing admin user, 3 products, 9 product images, 5 policies; homepage media record retained. Existing account was not recreated.
- Fresh Vercel Preview deployment: `dpl_FC3GmxhqzJWuQEupp9MoXxBCHMkH`, URL `https://nexsora-storefront-z76g5ft58-nexora-apparel.vercel.app`, commit `daef75d18d538cfb08a248eb9488c0d854144626`, state READY.
- Live smoke checks on this deployment: homepage, Shop, Product, Cart, Store Manager, order tracking, products API, homepage-content API, policies API and checkout-status all returned HTTP 200; admin setup-status returned `initialized:true`; order-tracking wrong-method guard returned 405; unauthenticated email-retry guard returned 401.
- Checkout remains fail-closed for Paystack and Flutterwave; transactional email remains disabled. No customer emails sent.
- Store Manager login form and initialized account are present on the correct database branch; interactive credential submission was not performed in this automated smoke test.
- Production domain and Production database remain unchanged. Do not promote until remaining payment, email and product verification gates are completed.


## Stage: Checkout country and FX presentation refinement

Updated: 2026-12-11

- Removed the customer-facing two-letter ISO country-code text field. The delivery-country selector is now the single source for the internal ISO alpha-2 value and country name; customers do not type or see the technical ISO code.
- Removed the duplicate country-name text field and unsupported free-text country entry. The delivery-country selector is populated with ISO alpha-2 country choices and localized English display names via `Intl.DisplayNames`; the selected option supplies the internal ISO code and country name.
- Phone number remains a plain telephone input; no country calling-code prefix is added by the checkout UI.
- Removed the visible FX-conversion attribution paragraph from the payment dialog. The server-side daily USD/NGN quote remains sourced from ExchangeRate-API Open Access at `https://open.er-api.com/v6/latest/USD`, validated for freshness (maximum 36 hours), and used for NGN payment totals. No FX fee or markup is applied.
- Existing provider recommendation logic remains country-based: Paystack for Nigeria and Flutterwave outside Nigeria, with fallback only when the preferred provider is unavailable. The popup continues to show available provider options and marks the recommendation.
- Payment release gates remain closed; no payment provider was activated and no production configuration was changed.
- Implementation commits: `fb52c768a14a26a7f827278abc999310ebc98309`, `ed17b31c8872fc7fcc8641e831dcd4f10859231d`, `245b0655efb56420f501f41bec4d8d7bfaa1b739`, `b4aba73c0acb7bfbe09264aea341901fdb446955`, `4f0d92fb791c62a7c3d8c78de250e57e964f8527`, and `ba4c06967d834276232cd958e293b48fdfe89e04`.
- GitHub Actions validation run `48773847827` (run #463) completed successfully for source commit `ba4c06967d834276232cd958e293b48fdfe89e04`. Preview deployment remains blocked by Vercel's `api-deployments-free-per-day` quota; no plan or billing settings were changed.


## Stage: Dedicated public store policies page

Updated: 2026-12-11

- Confirmed the existing public route is `/policies/`; it now functions as a standalone Store Policies page, separate from the FAQ and general support content.
- Removed the standalone contact panel from the policy page so the page is focused on published policy sections. Customer support remains available through the existing footer/contact routes and the published Contact & Customer Support policy.
- Retained the existing policy API and Trust Centre publishing workflow. Only published policy records are rendered; no policy content was invented or duplicated.
- Added stable in-page section anchors for Shipping & Delivery (`#shipping`), Returns & Refunds (`#returns`), Privacy (`#privacy`), Terms (`#terms`), and Contact & Support (`#contact`), matching existing footer links.
- Preserved the existing storefront styling and monolithic API architecture. No new API function or database migration was added.
- Implementation commits: `df87cc3480bcf990a7dbb6a3ab8908c93a84f9f6`, `5de15e10ad4425270967b197cff682fb70b387c4`.
- CI validation and Preview deployment are pending. Production remains unchanged.


## Stage 1: Release integration audit and correction — 2026-12-11

**Status: COMPLETE — source integration, CI, and updated Preview runtime smoke checks passed.**

- Audited PR #4 and integration branch. PR remains open and mergeable; no unresolved inline review threads were returned.
- Final Stage 1 source head at audit: `63c3bf7f5b98f6285bb0ce1808dcbec6dd373849` (ledger update included).
- Corrected Flutterwave callback transaction-ID validation. The prior escaped regular expression rejected numeric IDs; a strict reusable validator now accepts only 1–30 decimal digits. Added regression coverage.
- Corrected transactional sender identity from the mistyped `notifications.shopnexsora.store` to the configured authenticated `notifications.nexsora.store`. Updated the sender-domain test.
- Strengthened paid-order reconciliation. The repository now locks the matching pending order and payment attempt, updates the order to paid first, and only then marks the attempt successful. Added a SQL-shape regression test for the paired transition.
- Expanded `.github/workflows/validate-storefront.yml` to run the complete Node.js test suite via `npm test`, rather than only the DSers CSV tests.
- CI push run #488, ID `48804328614`, for source SHA `63c3bf7f5b98f6285bb0ce1808dcbec6dd373849`: syntax checks passed, relative CommonJS import checks passed, **74 tests passed, 0 failed**. Run URL: https://github.com/Nexora-Apparel/nexsora-storefront/actions/runs/48804328614.
- Vercel Preview deployment `dpl_5jivaUrXinEzFhuQBV4C1opj2JWj` is **READY** for the same source SHA. URL: https://nexsora-storefront-l2hqufrm3-nexora-apparel.vercel.app/.
- Preview smoke checks on the latest deployment returned HTTP 200 for homepage, Shop, Cart, existing Store Manager login page, order tracking, dedicated Store Policies page, `/api/products`, `/api/homepage-content`, and `/api/policies`.
- `/api/products` returned the existing published catalogue. `/api/checkout-status?country=NG` returned HTTP 200 with Paystack, Flutterwave, and order creation all disabled, as intended. The latest deployment returned HTTP 200 on all 10 smoke-test routes; `/api/products` returned 2 published products. No order, payment, or email was created or sent. Existing Store Manager credential login was not submitted.
- Investigated the historical failed Vercel deployment `dpl_53sgVLxsqZyh9E3AUyRcGjeRAB8x`: it failed on obsolete source SHA `267a9528b46da22ac02399a15dfadb8542b612bf` because that old deployment contained more than the Hobby 12-function limit. It is not appropriate to redeploy that obsolete source. The corrected monolithic integration branch now deploys successfully with the current source SHA above.
- Existing Vercel project configuration, Production environment, Production database, DNS, billing, and plan were not changed.

### Remaining release work (outside Stage 1)

1. Complete sandbox provider account, currency, callback, webhook, and end-to-end tests before enabling either payment provider.
2. Verify the actual Resend sender domain and run controlled transactional-email tests before enabling email.
3. Configure and verify an automatic email retry schedule only after confirming the supported Vercel Schedules capability and Production execution controls. The retry handler exists, but no schedule is currently registered; email remains disabled.
4. Review and approve Production database migrations, prepare a recoverable backup, and complete Production security checks.
5. Complete the remaining Preview browser interaction checks, then merge and promote only after all release gates pass.

**Release gates remain closed:** `NEXSORA_CHECKOUT_READY`, `NEXSORA_ORDER_CREATION_READY`, and `NEXSORA_EMAIL_ENABLED` were not enabled by this stage.


## Stage 2: Preview, payment, email and Production database readiness — 2026-12-11

**Status: PARTIAL — source fixes and migration rehearsal completed; live provider credentials, Production data provisioning, and a fresh Preview deployment remain blocked.**

### Source changes
- Added support for Paystack's current `Paystack-Signature` header, preferring it over legacy `x-paystack-signature`; timestamped raw-body HMAC-SHA512 verification remains enforced by the adapter. Legacy signature support remains for integrations not yet migrated.
- Updated the cart payment dialog to always display both Paystack and Flutterwave, with Paystack recommended for NG and Flutterwave for non-NG countries. Both remain visibly disabled until server-side release gates and provider credentials are verified.
- Corrected the transactional sender to `orders@notifications.shopnexsora.store`, matching the Resend domain actually verified for the `shopnexsora.store` domain. The similarly named unverified typo domain `notifications.shopnexora.store` remains untouched.
- Added a Vercel Schedules static path schedule named `nexsora-order-email-retries`, every 15 minutes, GET `/api/email-retries`, jitter 15 minutes. The route continues to require a bearer `CRON_SECRET`; email sending remains disabled unless `NEXSORA_EMAIL_ENABLED=true`.
- Added a production-only sensitive `CRON_SECRET` in Vercel. This does not enable email delivery. The Preview `RESEND_API_KEY` value cannot be retrieved by the connected Vercel environment-variable API, so no Production Resend key was copied or created.
- Latest Stage 2 application/config source SHA: `5bec0c724517e20b9df03c1282ed3cce23722ece`. Latest ledger head after this audit: `24906de14e6aa60bbf7fdf0f16d42b72e0b1c24f`.
- GitHub CI push run #502, ID `48807503422`, and PR run #503, ID `48807518861`, passed on application/config source SHA `5bec0c724517e20b9df03c1282ed3cce23722ece`. The subsequent ledger-only commit `24906de14e6aa60bbf7fdf0f16d42b72e0b1c24f` also passed push run #504, ID `48808148860`, and PR run #505, ID `48808158375`. Syntax checks and relative-import validation passed; **75 tests passed, 0 failed** on both runs. Push run #504: https://github.com/Nexora-Apparel/nexsora-storefront/actions/runs/48808148860.

### Preview deployment limitation
- Latest deployed Preview remains `dpl_3bsvrweVVqmoeGkH9Tzr62bx6Q6C` at https://nexsora-storefront-b4f93ekb9-nexora-apparel.vercel.app/, source SHA `43020bd29493f4173155325b5f78f209fcd684f2`. It does not contain the later cart UI, corrected email sender or Schedules changes.
- A new Preview deployment for source SHA `5bec0c724517e20b9df03c1282ed3cce23722ece` was requested but Vercel rejected it with HTTP 402 `api-deployments-free-per-day`, `retryAfter=86400` (more than 100 deployments in the 24-hour window). The later ledger-only commit did not change application code and does not need a separate Preview build. No quota bypass, CLI workaround, billing or plan change was attempted. A fresh Preview build and browser interaction check must wait until the quota resets.

### Provider environment audit (names and targets only; secret values were not retrieved)
- `PAYSTACK_PUBLIC_KEY` and `PAYSTACK_SECRET_KEY` exist only in Production environment metadata. Their values were not inspected; do not assume they are test keys.
- No Preview Paystack sandbox keys or Paystack webhook signing secret are configured.
- No `FLW_SECRET_KEY` or `FLW_WEBHOOK_SECRET_HASH` variables are configured.
- No checkout release flags or `NEXSORA_CHECKOUT_CALLBACK_URL` are configured. No payment/order release gates were opened.
- Provider sandbox E2E testing is therefore blocked until the user configures test credentials and webhook secrets in Preview. Required tests include successful, failed, cancelled, duplicate webhook, reference/amount/currency mismatch, and reconciliation idempotency.
- Flutterwave's official v3 docs require verifying the provider transaction by ID and checking tx_ref, successful status, currency and amount before granting value; the code does this with exact amount matching. Account-specific USD acceptance and settlement currency still require verification in the merchant dashboard/provider account. References: https://developer.flutterwave.com/docs/transaction-verification and https://developer.flutterwave.com/docs/webhooks.
- Paystack current webhook docs require the raw body, timestamp tolerance, HMAC-SHA512 with the webhook signing secret and the `Paystack-Signature` header; the handler now reads this header. Reference: https://paystack.com/docs/payments/webhooks/.

### Production database audit and safe rehearsal
- Production/default Neon branch: `br-sparkling-scene-aw9rrrrt`. Read-only audit found 0 products, 0 admin users and 0 orders; the current Preview branch has 3 products, 9 product images, 5 store policies, one homepage-content row and 1 existing admin user.
- Production schema was missing migration additions from `0007` through `0014`, including fulfilment fields, private supplier stock fields, homepage content, product variants, payment attempts, checkout rate limits, customer phone and the email outbox.
- Created a point-in-time, no-compute Production snapshot branch: `backup/pre-production-release-20261211`, ID `br-falling-term-awn0m8fz`, parent `br-sparkling-scene-aw9rrrrt`, state READY.
- Created a separate migration rehearsal branch: `staging/release-migration-rehearsal-20261211`, ID `br-small-art-awox8h70`, parent `br-sparkling-scene-aw9rrrrt`.
- Applied migrations `0007` through `0014` to the rehearsal branch only. All eight migration scripts executed successfully. Verified expected order, product, order-item, payment-attempt, checkout-limit, email-outbox and homepage-content columns, constraints and indexes.
- No schema migration, product/policy/admin data copy, or other write was made to the Production/default branch.
- Production data provisioning remains a release blocker: the published catalogue, images, policies, homepage content and existing Store Manager account must be migrated/created safely before promotion. Existing admin password hashes/sessions must not be copied without explicit approval; no account was copied.

### Email configuration
- Resend domain `notifications.shopnexsora.store` is verified and sending-enabled. Sender code now matches it.
- Preview has `RESEND_API_KEY`, `CRON_SECRET`, and `NEXSORA_EMAIL_ENABLED=false` in environment metadata. Production has a new `CRON_SECRET`, but no `RESEND_API_KEY` and no explicit enable flag; sending therefore remains off.
- No test or customer emails have been sent.
- Before enabling email, configure a sending-only Resend key for Production, verify the schedule after a Production release, and run a controlled transactional delivery test with approval.

### Remaining release blockers
1. Vercel daily deployment quota: wait for reset, then deploy latest SHA `5bec0c724517e20b9df03c1282ed3cce23722ece` to Preview and verify payment popup, admin, tracking and policies.
2. Add Paystack test public/secret keys and webhook signing secret to Preview; add Flutterwave test secret and webhook hash; set Preview callback URL. Keep all release flags false until sandbox tests pass.
3. Verify Flutterwave account-specific USD charging and settlement details; do not equate USD display/charge with USD settlement.
4. Add Production Resend sending-only API key; keep email disabled until a controlled delivery test is approved.
5. Review the migration rehearsal results and prepare an explicit, reversible Production migration plan for `0007`–`0014`.
6. Safely provision the Production catalogue, images, policies, homepage content and first Store Manager owner account. Production currently has no products or admin users.
7. Complete Production backup/rollback review, then open payment/email gates only after all tests pass.

**Release gates remain closed. Production branch remains unchanged.**


- Existing Preview smoke check on the last available deployment: `/api/email-retries` returned 401 without a bearer token (expected protected-route behaviour); `/api/checkout-status?country=NG` returned 200 with checkout/order creation false and both providers disabled; `/api/products` returned 200 with 2 published products.
- Production-only `CRON_SECRET` environment variable was created as a sensitive value (ID `ZX0XOezVaEluuVQN`); its secret value is not recorded. Preview retains its own secret. Production email remains disabled because no Production Resend key or enable flag is configured.


### Stage 2 payment verification regression coverage follow-up
- Added a positive Flutterwave verification test plus reference, currency and amount mismatch cases.
- Latest Stage 2 functional source SHA: `d51a5135775754a0239e94a21571a54b417fcef4`.
- CI push run #508, ID `48808442953`: syntax checks, browser-module checks, relative-import validation and **76 tests passed, 0 failed**. The application code still has not been redeployed to Preview because the Vercel daily deployment quota remains exhausted.


### Production fail-closed configuration hardening — 2026-12-11
- Added a Production-only sensitive `CRON_SECRET` (generated, value not recorded) for the authenticated 15-minute order-email retry schedule.
- Added explicit Production `false` values for `NEXSORA_CHECKOUT_READY`, `NEXSORA_ORDER_CREATION_READY`, `NEXSORA_EMAIL_ENABLED`, `PAYSTACK_NGN_ENABLED`, `FLUTTERWAVE_USD_ENABLED` and `FLUTTERWAVE_NGN_ENABLED`. This prevents accidental activation if provider keys are later configured. No Production payment or email capability was enabled.
- Confirmed by Vercel environment metadata that Production has the new fail-closed flags and CRON secret. Production still has no `RESEND_API_KEY`, Flutterwave secret/hash or Paystack webhook signing secret. Preview's Resend key and cron secret remain Preview-only.
- Production database migrations `0007`–`0014` remain rehearsed only on `br-small-art-awox8h70`; the Production default branch was not changed. The backup branch remains `br-falling-term-awn0m8fz`.
- Current tested functional source SHA remains `d51a5135775754a0239e94a21571a54b417fcef4`, CI run #508 `48808442953`: **76 passed, 0 failed**. Preview redeployment remains blocked by the Vercel 24-hour deployment quota.


### Flutterwave webhook Preview endpoint — 2026-12-11
- Vercel Preview deployment created successfully after the previous daily quota rejection cleared.
- Deployment ID: `dpl_DTFVfZbF1LCMGaZmxj5SXartuUhM`; state **READY**.
- Preview URL: https://nexsora-storefront-c5umh9z4b-nexora-apparel.vercel.app
- Source branch: `integration/release-reconciliation`; source SHA: `d51a5135775754a0239e94a21571a54b417fcef4`.
- Flutterwave webhook URL for the dashboard: https://nexsora-storefront-c5umh9z4b-nexora-apparel.vercel.app/api/webhooks/flutterwave
- Live route probe returned HTTP 405 with `Allow: POST` and JSON `method_not_allowed` for GET. This confirms the deployed route is reachable and enforces POST; it does not yet prove valid Flutterwave signature verification or webhook event processing.
- No Production deployment, database migration, payment activation, or email activation was performed. Keep payment gates closed pending sandbox webhook/E2E validation.


### Preview redeployment after quota reset — 2026-12-11
- User confirmed `FLW_WEBHOOK_SECRET_HASH` was added to the Vercel Preview environment. A fresh Preview build was required because environment changes do not update an already-built deployment.
- Vercel deployment history was inspected for project `nexsora-storefront`. One historical ERROR record was found: `dpl_53sgVLxsqZyh9E3AUyRcGjeRAB8x`, branch `development/storefront-build`, SHA `267a9528b46da22ac02399a15dfadb8542b612bf`. It is not the active integration branch and was not blindly redeployed. Quota-rejected create attempts do not necessarily create deployment records, so no further quota-failed IDs were visible in deployment history.
- Created a fresh Preview deployment from `integration/release-reconciliation`, SHA `8aa666b815e6b763effe2678b0fa2dabe1e2bf37`, with force-new build/no cache so it reads current Preview environment variables.
- New deployment ID: `dpl_8sesHoSmdd8HuysRu61GBWG2QEZ8`; state **READY**.
- New Preview URL: https://nexsora-storefront-1oh3hxwj4-nexora-apparel.vercel.app
- Flutterwave webhook endpoint for the new Preview deployment: https://nexsora-storefront-1oh3hxwj4-nexora-apparel.vercel.app/api/webhooks/flutterwave
- Live GET route probe returned HTTP 405 with `Allow: POST` and JSON `method_not_allowed`, confirming the new deployment serves the route. This is not a substitute for a signed POST delivery from Flutterwave.
- No Production deployment, environment changes, DB migration, DNS change, payment activation, or email activation was performed. All Production release gates remain closed.


## Stage: Preview sandbox checkout gate audit — 2026-12-11

- Created Preview-only flags for `NEXSORA_CHECKOUT_READY`, `NEXSORA_ORDER_CREATION_READY`, `PAYSTACK_NGN_ENABLED`, and `FLUTTERWAVE_USD_ENABLED`; no Production targets were added.
- Initial fresh redeployment `dpl_HS9Yc1p3xB2AWv5zYJ3QJC2a8fAq` reached READY on source SHA `8aa666b815e6b763effe2678b0fa2dabe1e2bf37`.
- Release gate review found Preview `PAYSTACK_WEBHOOK_SECRET` absent and Flutterwave webhook signature protocol / signed delivery not yet confirmed. Presence of masked provider keys does not prove they are valid Test Mode credentials.
- To preserve fail-closed payment handling, reset all four Preview flags to `false`. Production variables remain unchanged; `NEXSORA_EMAIL_ENABLED` remains false.
- Started fresh Preview redeployment `dpl_AC6kv91DBvpMfStSMnj9wYqSCDud` at URL `https://nexsora-storefront-709f2azxt-nexora-apparel.vercel.app` to load the fail-closed Preview settings. Deployment status at ledger update: INITIALIZING.
- No test charge, customer order, email, Production migration, or Production deployment was performed.
- Next gates: configure Paystack Test Mode signing secret; confirm Flutterwave dashboard signature protocol and handler compatibility; validate provider Test Mode credentials without charging; run signed webhook and payment reconciliation E2E tests; only then enable Preview checkout and order creation.


## Stage: Flutterwave v4 migration assessment — 2026-12-11

- Added `docs/flutterwave-v4-migration-plan.md` in commit `e95ebc4d7bb2b172f83e61178cf355c4a6090483`.
- Official v4 documentation confirms this is a broader API migration, not only a webhook change: OAuth 2.0 client-credentials authentication; separate sandbox and production hosts; v4 customer/payment-method/charge resources; charge IDs such as `chg_...`; and v4 webhook envelope fields `type`, top-level `id`/ `timestamp`, `data.reference`, and `data.status=succeeded`.
- v4 webhook authentication uses HMAC-SHA256 over the exact raw request body, Base64 digest, and the `flutterwave-signature` header using the configured webhook secret hash.
- Current NEXSORA adapter is v3 end-to-end: `/v3/payments` initialization, `/v3/transactions/{id}/verify` verification, `verif-hash` webhook validation, numeric transaction IDs and v3 payload parsing. Do not change only the webhook handler or switch the dashboard before the charge and verification path is migrated.
- Migration plan requires a version-explicit v4 adapter, OAuth token lifecycle, v4 checkout/customer/payment-method/charge flow, v4 charge retrieval and strict reference/amount/currency/status checks, dual-version webhook parser, idempotency, and regression tests.
- **Owner action deferred:** do not switch Flutterwave credentials/API version yet. Once v4 code is complete, owner should switch Test Mode only and supply v4 sandbox client ID/secret into Preview-only Vercel variables. Production credentials and settings must remain untouched.
- All Preview payment flags remain false. No charge, order, email, Production deployment, or Production configuration change was performed.
- Official references reviewed: https://developer.flutterwave.com/v4/docs/authentication ; https://developer.flutterwave.com/v4/docs/environments ; https://developer.flutterwave.com/v4/docs/webhooks ; https://developer.flutterwave.com/v4/api/charges/charges_post ; https://developer.flutterwave.com/v4/api/charges/charges_get .



## Stage: Flutterwave v4 webhook primitive — 2026-12-11

- Implemented isolated helper `verifyFlutterwaveV4Webhook(rawBody, signature, env)` in `lib/payments/provider-adapters.js`. It computes HMAC-SHA256 over the exact Buffer bytes, encodes Base64, and compares signatures with `timingSafeEqual`; missing raw bytes/signature/secret fail closed.
- Added `isValidFlutterwaveV4ChargeId` for v4 `chg_...` identifiers without changing the existing v3 numeric transaction-ID validator.
- Added unit coverage for valid signatures, tampered raw body, invalid signature, missing secret, non-Buffer body, and v3/v4 ID separation in `tests/provider-adapters.test.js`.
- Code commits: adapter `82dedd3f51dda329917850c14fdc17d1e9ee38b2`; tests `5c3388759f82d2fcd4fe7d6b6d07b1249d73812b`; v4 flow documentation correction `f92fdcc9f51bb347ead1bfc940248fb563ae4592`.
- Test status: not yet executed in GitHub Actions; the CI workflow run query returned no run for the test commit. Do not describe tests as passing until a run is observed.
- These helpers are not wired into the active handler; v3 checkout/webhook behavior is unchanged. No v4 payment initialization, charge verification, Preview deployment, dashboard switch, or payment activation has occurred.
- Corrected v4 integration architecture: OAuth 2.0 client credentials, 600-second access tokens, and the Orchestrator direct-charge flow requiring customer and payment_method objects. This is not a drop-in hosted-link equivalent to the existing v3 checkout. A compatible customer payment UX must be designed and tested before switching the dashboard.
- Owner action remains deferred: do not switch Flutterwave to v4 yet. Preview payment flags remain false; Production untouched.



### Flutterwave v4 OAuth and charge verification implementation — 2026-12-11
- Added Preview-oriented v4 OAuth client-credentials token acquisition with 600-second token caching and a 60-second refresh buffer; credentials are read only from `FLW_V4_CLIENT_ID` and `FLW_V4_CLIENT_SECRET`. No credential values are logged.
- Added v4 sandbox charge retrieval at `GET https://developersandbox-api.flutterwave.com/charges/{id}` and strict verification of `chg_...` ID, reference, succeeded status, amount and currency. Existing v3 verification path remains the default unless `FLW_API_VERSION=v4` is explicitly set.
- Wired the webhook handler to choose v4 raw-body signature verification and v4 event fields only when `FLW_API_VERSION=v4`; otherwise existing v3 `verif-hash` behavior remains unchanged.
- Added OAuth/charge verification tests and v4 webhook tests. First CI run exposed 3 failing v4 tests: the v4 branch was placed after the v3 numeric-ID guard, v4 still required the v3 secret key, and one test expected an unsupported underscore in the charge ID. These defects were corrected in commits `2c926d820be622687b9d24e50d02d06478faf48a` and `ec081805f7603e6adc13932ec4833a0829dac72a`.
- Latest CI rerun for the corrected commits is pending/not yet observed. No passing claim until run completion.
- Important remaining blocker: v4 checkout initiation is not implemented. Flutterwave's documented v4 Orchestrator is a direct-charge flow requiring customer and payment-method data, and its response may require further authorization or a redirect. Existing NEXSORA checkout creates a v3 hosted payment link; do not switch the dashboard or enable checkout until a compatible v4 customer payment UX and full sandbox E2E are implemented.
- No Preview deployment, dashboard switch, payment activation, Production config change, live charge, order or email occurred.



### Flutterwave v4 CI verification — 2026-12-11
- Corrected v4 verification routing and charge-ID test expectations. The latest source commit containing the fixes is `ec081805f7603e6adc13932ec4833a0829dac72a`.
- GitHub Actions workflow run #539? exact run ID `48877100419`, source validation: **SUCCESS**. Syntax checks passed; relative import validation passed; complete Node test suite: **80 passed, 0 failed**.
- The prior failed run `48876988789` reported 77 passed / 3 failed; all three failures were addressed and the subsequent full run passed.
- Latest ledger-only commit will follow this entry. No Preview deployment or payment switch yet.


## 2026-12-11 — Paystack webhook secret confirmation and Flutterwave v4 checkout decision

- User confirmed the Paystack webhook signing secret has been generated and added to Vercel Preview. A masked Vercel environment audit independently confirmed `PAYSTACK_WEBHOOK_SECRET` exists in Preview (sensitive value not retrieved). Preview Paystack public/secret keys and Flutterwave v3 secret/webhook hash also exist; values were not decrypted or inspected.
- Preview release switches remain fail-closed: `NEXSORA_CHECKOUT_READY=false`, `NEXSORA_ORDER_CREATION_READY=false`, `PAYSTACK_NGN_ENABLED=false`, `FLUTTERWAVE_USD_ENABLED=false`. Production checkout/order/payment flags remain false. No deployment or payment test was triggered by this audit.
- Dispatcher audit: `api/index.js` sets `bodyParser:false`, captures request bytes into `req.rawBody = Buffer.concat(chunks)`, then parses JSON. The Flutterwave v4 webhook handler can receive exact raw bytes for HMAC verification.
- Flutterwave documentation review (11 Dec 2026): hosted Checkout/Standard is documented under the v3 API and creates a hosted link through `POST https://api.flutterwave.com/v3/payments`; v4 documentation currently lists Charges, Customers, Payment Methods and Orchestration, while Direct Charge requires payment details to be collected in the merchant UI. No v4 hosted-checkout endpoint was found in the official v4 API reference. Sources: https://developer.flutterwave.com/docs/collections-inflow/flutterwave-standard ; https://developer.flutterwave.com/v4/api ; https://developer.flutterwave.com/docs/collections-inflow/direct-charge .
- Engineering decision: do not invent a v4 hosted checkout endpoint or send card data through NEXSORA. Existing v4 OAuth, charge verification and signed webhook groundwork is not sufficient to launch checkout. Before implementation, resolve whether the merchant's dashboard “Switch to v4” changes the hosted-checkout product/API version or only the API credential mode. Preserve v3 Standard hosted checkout unless Flutterwave confirms a supported v4 hosted flow; if v4 direct-charge is required, implement only an approved secure payment-method flow with documented customer authorization and never store/log raw card data.
- Latest known source head at audit start: `81becd3d65717d6c1200aa12dc2bc0c58218e2c5`; PR #4 remains open and unmerged. No code deployment, Production change, order, charge, or email was performed.


## 2026-12-11 — Paystack signature protocol and Preview deployment freshness check

- Official Paystack webhook documentation confirms the new `Paystack-Signature` protocol: `t=<unix>,v1=<key-id>:<HMAC-SHA512>`; HMAC input is timestamp + `.` + exact raw body, keyed by the full `whsec_` secret; timestamp tolerance is 300 seconds; multiple `v1` signatures must be considered during rotation. Legacy `x-paystack-signature` remains HMAC-SHA512 over raw body using the API secret while present. Source: https://paystack.com/docs/payments/webhooks/ .
- Existing `verifyPaystackWebhook` implementation matches the documented timestamped SHA-512 protocol, checks all `v1` entries, enforces ±300 seconds, uses constant-time hex comparison, and retains legacy API-secret verification fallback. Existing unit coverage includes valid and stale timestamped signatures plus legacy signatures.
- Current safe Preview deployment rechecked: `dpl_AC6kv91DBvpMfStSMnj9wYqSCDud`, READY, source SHA `8aa666b815e6b763effe2678b0fa2dabe1e2bf37`. The Paystack signing secret was added later (Vercel env updatedAt `1797023238828`), so this deployment predates the secret and is not suitable for signed-webhook E2E. New ledger head after the prior entry is `ef4194e71506720ec9028bdda029eca82c97c00d`; no deployment triggered or attempted because of the existing Preview deployment quota restriction.
- Next gate: after Preview deployment quota permits, deploy current integration branch, confirm deployed source SHA includes the Paystack verifier and secret configuration, configure the exact Test Mode webhook endpoint, then test genuine signed event delivery and invalid-signature rejection. Keep all payment switches false until this passes.


## 2026-12-11 — Preview deployment quota blocker and CI verification

- User confirmed Flutterwave dashboard has NOT been switched to v4. Maintain the existing v3 Standard hosted-checkout configuration; do not instruct a dashboard switch unless a documented v4 hosted flow is confirmed and implemented.
- Attempted fresh Preview deployment from integration branch commit `4f57ffafe1289af51e07b825237b1a5578141aca` to the existing Vercel project. First request was rejected for malformed target placement (corrected by omitting target so the deployment defaults to Preview). Corrected request then returned HTTP 402 `payment_required`, resource `api-deployments-free-per-day`, message “more than 100” and `retryAfter=86400`. No deployment was created. This is a Vercel team deployment quota restriction, not a source/build error. No CLI deployment fallback is available in the connected tool environment. Do not bypass by changing billing/plan/team security. Retry after the 24-hour window or after user resolves the quota in Vercel.
- GitHub Actions validation on commit `4f57ffafe1289af51e07b825237b1a5578141aca` succeeded for both push run `48877705684` and pull_request run `48877713360`. Both ran syntax validation for monolith API/handlers and browser modules, relative CommonJS import validation, and the complete Node test suite: **80 passed, 0 failed, 0 skipped** (job `150310692586`; test duration ~707 ms). PR #4 remains open; no merge.
- Paystack webhook signing secret remains confirmed present in Preview but cannot be validated by a newly deployed Vercel function until deployment quota is cleared. Existing safe Preview deployment `dpl_AC6kv91DBvpMfStSMnj9wYqSCDud` is older than the secret update; do not treat it as signed-webhook verification evidence.
- Release flags remain false in Preview and Production. No payment test, order, email, Production deploy, schema migration, or dashboard version switch was performed.
- Next sequence after quota clearance: deploy Preview from the then-current integration head; confirm deployed SHA; verify Paystack Test Mode endpoint and signed-event acceptance plus invalid-signature rejection; then test Flutterwave v3 Standard hosted-checkout initialization and signed v3 webhook. Only revisit v4 if Flutterwave confirms a supported hosted checkout path compatible with NEXSORA's customer experience.


## 2026-12-11 — Flutterwave v4 checkout fail-closed guard

- Added an explicit guard in `initializePayment`: when `FLW_API_VERSION=v4`, Flutterwave checkout initiation now fails before any network request with a clear unsupported-flow error. This prevents the dangerous mixed state where charge verification/webhook handling use v4 while checkout creation still posts to the v3 Standard endpoint.
- Added regression test proving v4 mode rejects initialization and performs zero network calls. Existing v3 Standard hosted checkout test remains intact.
- Source commits: guard `204349d704a604c57781ccb46deec8b5fa43b7f3`; regression test `c1e212f45ae64f046b51657b2b02baf0f0e056ac`.
- GitHub Actions push run `48878582375` completed successfully: syntax checks, browser module syntax, relative CommonJS import checks and full test suite **81 passed, 0 failed, 0 skipped** (job `150313777536`, ~906 ms). PR #4 remains open/unmerged.
- Vercel Preview deployment remains blocked by the 100/day API deployment quota (402, retryAfter 86400). No workaround or plan change attempted. The Paystack webhook secret remains present in Preview but has not yet been exercised by a newly deployed function. All checkout/payment flags remain false.


## 2026-12-12 — Preview deployment restored and release smoke checks

- Vercel's earlier API deployment quota rejection (api-deployments-free-per-day, HTTP 402) is no longer blocking deployment creation. A single fresh Preview deployment was created from the exact integration branch head 089c9b6cb406c9f2341d819ae89c1ad6cfe4dbd1.
- Deployment: dpl_CJFf5gwW7GWMYFEqPnaU3sjSkzeH; URL: https://nexsora-storefront-jt895atdy-nexora-apparel.vercel.app; final state READY. Vercel build completed successfully; no Production target or Production deployment was requested.
- GitHub Actions push validation run 48878665044, job 150314067767: server/API syntax, browser module syntax, relative CommonJS import validation across 36 server files, and complete Node suite all passed; 81 passed, 0 failed.
- Preview HTTP smoke checks: storefront /, /shop/, /cart/, and /admin returned 200; /api/products returned 200; /api/admin/auth/setup-status returned initialized:true (existing owner setup already exists); unauthenticated admin session returned expected 401. Both webhook endpoints return 405 for GET and advertise POST-only behavior.
- Preview /api/checkout-status returns enabled:false, orderCreationReady:false, checkoutReady:false; Paystack and Flutterwave both remain preparing. Preview release switches remain false. /api/config exposed a pk_test_ Paystack public key; Preview Paystack secret/signing secret, Flutterwave v3 secret/webhook hash, and Resend key are present as masked environment variables. No secret was decrypted. Presence alone does not prove Flutterwave key mode or successful provider authentication.
- Production custom domain shopnexsora.store is verified and attached to this Vercel project, but live HTTP check still serves the old Coming Soon page; https://shopnexsora.store/admin returns 404. The new Store Manager route works on the Preview URL. No domain reassignment, Production deployment, DNS change, Production database migration, or data import was performed.
- Remaining release gates: configure/confirm Test Mode webhook URLs in both provider dashboards; deliver a genuine signed test event from each provider and verify acceptance/rejection; run sandbox checkout and payment reconciliation; verify Resend delivery under a controlled recipient; resolve old Production custom-domain deployment; obtain explicit approval before Production migrations and Preview data/owner-account import. Keep all payment/email gates closed until evidence is complete.

## 2026-12-12 — Resend sender-domain verification audit

- Resend confirms the intended sender domain notifications.shopnexsora.store is VERIFIED with sending enabled; DKIM, SPF MX, SPF TXT and SPF CNAME records all report verified.
- A second Resend domain record exists for the misspelled notifications.shopnexora.store (missing the 's' in shopnexsora); it remains not_started. It was not deleted or modified because deletion requires owner confirmation.
- Preview RESEND_API_KEY is present as a masked environment variable. No email was sent; transactional email remains disabled pending controlled delivery verification and Production configuration.

## 2026-12-12 — Paystack dual-signature verification fix

- Paystack resend against Preview deployment `dpl_F8AX69vbcBrKMiG8T4G7ZtUW5Vyk` continued returning HTTP 401 after the Preview signing-secret environment variable was updated. The deployed runtime still used source SHA `089c9b6cb406c9f2341d819ae89c1ad6cfe4dbd1`; no runtime logs were available for the event window.
- Updated Paystack webhook verification to independently try the timestamped `Paystack-Signature` and legacy `x-paystack-signature` headers against their respective configured secrets. A valid legacy signature is no longer rejected solely because modern signing-secret verification fails. The exact raw request body remains the signed input.
- Added regression coverage for valid legacy fallback when modern verification fails.
- Source commits: adapter `ca43de63c9cb75b120d8dd00eede1d956b2d6059`; handler `5e5e24dacd039027d518d018299ab9334a95b073`; tests `72119e22482ca161e98ef73bc4d76dcb503c4337`.
- GitHub Actions run `48904814069`, job `150404869316`: syntax checks, browser module syntax, relative CommonJS import validation across 36 server files, full Node suite **82 passed, 0 failed, 0 skipped**. Run completed SUCCESS.
- Next: deploy exact tested source SHA `72119e22482ca161e98ef73bc4d76dcb503c4337` to Preview only, smoke-check, then resend existing Paystack Test Mode event. A 200 response establishes signature acceptance; the unrelated test transaction may still fail NEXSORA payment-attempt matching because it was not initiated by NEXSORA.
- Checkout, order creation, provider activation, email sending and Production deployment remain disabled. PR #4 remains open/unmerged.


## 2026-12-12 — Paystack dual-signature Preview deployment

- Deployed the CI-passing Paystack fix to Preview: deployment `dpl_H33DWKm7awrFXp9WJsaCxM2HyTKy`, URL `https://nexsora-storefront-dg06mb4ad-nexora-apparel.vercel.app`, READY.
- Vercel metadata confirms exact source SHA `72119e22482ca161e98ef73bc4d76dcb503c4337` on `integration/release-reconciliation`.
- Smoke checks: storefront / HTTP 200; Store Manager /admin HTTP 200; Paystack webhook GET returns expected 405 with Allow: POST; checkout-status HTTP 200 with enabled=false, orderCreationReady=false, checkoutReady=false, canSubmitOrder=false; both providers remain preparing.
- This Preview deployment has the updated dual-signature verifier. Paystack dashboard destination must now be updated to `https://nexsora-storefront-dg06mb4ad-nexora-apparel.vercel.app/api/webhooks/paystack` before resending the existing Test Mode event.
- No Production domain or DB changes; no checkout activation, order creation, email sending or PR merge.


## 2026-12-12 — Paystack 401 root-cause audit: stale event destination

- Audited the active Preview webhook deployment and both historical destinations using Vercel deployment metadata.
- Current intended destination `nexsora-storefront-dg06mb4ad-nexora-apparel.vercel.app` is deployment `dpl_H33DWKm7awrFXp9WJsaCxM2HyTKy`, READY, source SHA `72119e22482ca161e98ef73bc4d76dcb503c4337` (the CI-tested dual-signature verifier).
- The original destination `nexsora-storefront-jt895atdy-nexora-apparel.vercel.app` is deployment `dpl_CJFf5gwW7GWMYFEqPnaU3sjSkzeH`, source SHA `089c9b6cb406c9f2341d819ae89c1ad6cfe4dbd1` (pre-fix source).
- The intermediate destination `nexsora-storefront-bssdh0pow-nexora-apparel.vercel.app` is deployment `dpl_F8AX69vbcBrKMiG8T4G7ZtUW5Vyk`, also source SHA `089c9b6cb406c9f2341d819ae89c1ad6cfe4dbd1` (pre-fix source).
- Vercel metadata shows Preview `PAYSTACK_WEBHOOK_SECRET` updated at 2026-12-12T00:10:43Z, before the tested deployment was created at 2026-12-12T00:20:23Z. The current Preview deployment therefore post-dates the secret update. No secret values were decrypted or inspected.
- User confirmed Paystack's current Test Mode dashboard URL is the dg06mb4ad endpoint, but the pending event's displayed webhook destination remains the original jt895atdy endpoint; the latest reported 401 is therefore not evidence against the current fix because the event is still targeting pre-fix code. Its retry attempts have reached the provider's attempt limit (6).
- Source audit confirms current verifier follows Paystack's documented protocols: raw-body HMAC-SHA512; timestamp + dot + raw body keyed with the full whsec_ secret for Paystack-Signature; raw-body HMAC keyed with the Test Mode API secret for legacy x-paystack-signature; constant-time comparison and support for multiple v1 signatures. Official docs: https://paystack.com/docs/payments/webhooks/.
- Root cause of the observed 401 test result: stale event delivery destination points to a pre-fix deployment, not the currently configured Preview endpoint. No further verifier code change is justified from this evidence.
- Next validation must use a newly generated Paystack Test Mode event after confirming the dashboard's active Test Mode URL remains dg06mb4ad. Verify the new delivery attempt's actual destination is dg06mb4ad before interpreting its response. Do not reactivate the exhausted event or enable checkout. A non-NEXSORA test payment can prove signature acceptance only; full order reconciliation still requires a NEXSORA-generated payment reference.
- All Preview/Production checkout and order-creation gates remain false; PR #4 remains open and unmerged.


## 2026-12-12 — Paystack Legacy webhook follow-up: Preview environment and verifier audit

- User reported that the Paystack dashboard webhook configuration is labelled **Legacy**, and a newly generated Test Mode `charge.success` event still received HTTP 401 `webhook_signature_invalid`.
- Read-only Vercel Preview environment metadata confirms both `PAYSTACK_SECRET_KEY` and `PAYSTACK_WEBHOOK_SECRET` are configured as sensitive Preview variables. Metadata only; neither secret was decrypted or inspected. The API secret variable was last updated 2026-12-11T15:26:42.699Z; the signing secret was last updated 2026-12-12T00:10:43.235Z. Presence does not prove the API secret is the matching Test Mode secret.
- The corrected deployment remains READY: `dpl_H33DWKm7awrFXp9WJsaCxM2HyTKy`, source SHA `72119e22482ca161e98ef73bc4d76dcb503c4337`.
- Audited `lib/handlers/payment-events.js`, `api/index.js`, and `lib/payments/provider-adapters.js` on `integration/release-reconciliation`. Handler requires the raw request body and calls `verifyPaystackWebhookHeaders`. The adapter independently checks `paystack-signature` (modern timestamped format) and `x-paystack-signature` (legacy HMAC-SHA512 over exact raw body keyed by `PAYSTACK_SECRET_KEY`). The code has a valid legacy fallback; no additional code defect is established by the supplied event payload.
- The event JSON alone cannot identify the HTTP signature header, its timestamp, the exact raw bytes received, or the destination URL. Therefore it cannot establish whether the 401 is caused by a mismatched Test Mode API secret, stale modern signature timestamp, wrong endpoint, or a payload/body alteration.
- Next diagnostic: inspect the specific new delivery attempt's destination hostname and attempt timestamp, and identify which signature header was sent (header names only; do not expose signature values). If Legacy `x-paystack-signature` was sent to the current `dg06mb4ad` deployment, confirm in Vercel's Preview environment that `PAYSTACK_SECRET_KEY` is the Test Mode API secret from the same Paystack account/mode that generated the event. Do not rotate either secret or patch code without this evidence.
- Checkout/order creation flags remain false; no Production changes; PR #4 remains open/unmerged.


## 2026-12-12 — Paystack API secret update and redeployment target mismatch

- User confirmed the Preview `PAYSTACK_SECRET_KEY` was edited and a redeployment was triggered.
- Read-only Vercel environment metadata confirms Preview `PAYSTACK_SECRET_KEY` `updatedAt=1797036565630`; no secret value was decrypted or inspected. `PAYSTACK_WEBHOOK_SECRET` was not changed.
- The newest deployment after the edit is `dpl_9mJqYfZgcRYuMCHkCVaWzoHB9xFX`, READY, but its source metadata identifies branch `main`, SHA `8d93508c20dd87a1a643206d1c9c55ea727e22df` (initial repository commit), not the Paystack-tested integration source `72119e22482ca161e98ef73bc4d76dcb503c4337`. This deployment is not accepted as the current webhook verifier deployment.
- Attempted to create a fresh Preview deployment from `integration/release-reconciliation` at exact tested SHA `72119e22482ca161e98ef73bc4d76dcb503c4337`. Vercel rejected the deployment with HTTP 402 `api-deployments-free-per-day`, `retryAfter=86400`. No new deployment was created; no quota, billing, or plan setting was changed.
- Current tested Preview deployment `dpl_H33DWKm7awrFXp9WJsaCxM2HyTKy` remains READY but predates the API-secret edit. A new deployment from the correct tested SHA is required before the next Paystack Legacy event test.
- Payment/order flags remain false; no test event was sent, no checkout/order/email was created, and no Production deployment or database change occurred.


## 2026-12-12 — Paystack fix redeployed after quota clearance

- Created fresh Preview deployment `dpl_DuffZ4cjAoF4Y8oEMK7dvo8VDnJb`, URL `https://nexsora-storefront-f6xdte11u-nexora-apparel.vercel.app`.
- Deployment reached **READY** with exact tested source SHA `72119e22482ca161e98ef73bc4d76dcb503c4337` from `integration/release-reconciliation`. Vercel metadata confirms the Paystack dual-header verifier commit.
- HTTP smoke checks: storefront `/` = 200; Store Manager `/admin` = 200; Paystack webhook GET = expected 405 with `Allow: POST`; `/api/checkout-status` = 200 with `enabled=false`, `orderCreationReady=false`, `checkoutReady=false`, `canSubmitOrder=false`; Paystack and Flutterwave both remain preparing.
- This deployment was created after the Preview environment secret update, so it inherits the updated Preview configuration. Secret values were not retrieved.
- New Paystack webhook destination for Test Mode: `https://nexsora-storefront-f6xdte11u-nexora-apparel.vercel.app/api/webhooks/paystack`.
- Next: generate a fresh Paystack Test Mode event and verify the delivery attempt targets the new hostname. Do not resend exhausted events. A standalone payment-link event tests signature acceptance only, not NEXSORA order reconciliation.
- No Production deployment/domain change, database migration/import, checkout activation, order creation, email send, or PR merge occurred. PR #4 remains open/unmerged.


## 2026-12-12 — Paystack webhook rejection diagnostics

- Added a non-sensitive diagnostic helper that reports raw-body presence/byte count, presence of modern and legacy signature headers, configured-secret presence, and independent cryptographic validity results. It never logs request bodies, signature values, secret values, customer details, or payment identifiers.
- Updated the Paystack webhook handler to emit the diagnostic object only when signature verification fails; the public response remains the generic HTTP 401.
- Commits: adapter `774c5ce1f0d486b24fb0b08bde18d84176ec356a`; handler `be1223a98d9e079fd34f532e43037a69df56a51e`.
- GitHub Actions validation: PR run `48949533474` and push run `48949530364`, both successful; full Node test suite **82 passed, 0 failed, 0 skipped**, syntax checks and relative imports across 36 server files passed.
- Preview deployment `dpl_CKVNhXfRcwCy2ac8n1JE8AndtEV2` READY from exact integration SHA `be1223a98d9e079fd34f532e43037a69df56a51e`; URL `https://nexsora-storefront-2qc5jkofn-nexora-apparel.vercel.app`. Preview only; no Production deployment or domain change.
- Next diagnostic: deliver one fresh Paystack Test Mode event to this exact Preview endpoint, then inspect Vercel runtime logs for `paystack_webhook_signature_rejected`. Interpret only the boolean fields; do not retrieve or share secrets, signatures, or customer payloads.
- Checkout/order-creation flags remain disabled. This instrumentation is not a signature acceptance pass; the payment gate remains closed until a fresh signed event is accepted and reconciliation tests pass.

## 2026-12-12 — Paystack raw-body failure isolated and parser correction deployed to Preview
- Runtime evidence from diagnostic deployment `dpl_CKVNhXfRcwCy2ac8n1JE8AndtEV2` showed `POST /api/webhooks/paystack` rejected because `rawBodyPresent=false` and `rawBodyBytes=0`, while both signature headers and both Preview secret configuration-presence checks were true. Both signature checks consequently failed. This establishes a raw-body capture defect as the immediate rejection cause; it does not establish that either configured key matches the originating Paystack Test Mode account.
- Corrected `api/index.js` parser behavior: it no longer returns early solely because `req.body` is populated; it preserves Buffer/string bodies, otherwise attempts to consume the request stream, and only serializes an already-parsed object if the stream yields no bytes.
- Source commit: `d9fd7927c4952177f91e5dc6ee0f8f8249a39ed4`.
- Preview deployment initiated: `dpl_9gZ9mXS5hbrJMHsWUHZxt4PKBiLP`, URL `nexsora-storefront-6p7x681ut-nexora-apparel.vercel.app`. Initial deployment state was INITIALIZING; final readiness and webhook acceptance remain unverified.
- No Production deployment, Production environment, custom domain, DNS, checkout flag, or database state changed.
- Release gate remains closed until the new Preview deployment is READY, a fresh signed Paystack Test Mode event records `rawBodyPresent=true` and one signature validator returns true, and reconciliation returns HTTP 200.


## 2026-12-12 — Paystack 404 reconciliation diagnosis and checkout gate audit

- User supplied a Paystack webhook response: HTTP 404 `payment_attempt_not_found`. This is distinct from the earlier signature rejection. The webhook handler reached reference lookup/reconciliation; the 404 means the supplied provider reference has no matching NEXSORA payment attempt.
- The supplied successful Paystack Test Mode event was generated from a standalone Paystack payment link, not from NEXSORA checkout. It therefore did not create an NEXSORA order or payment_attempt row and is not a valid order-reconciliation test.
- Read-only Neon Preview audit on branch `br-orange-breeze-awq3191t`: `orders=0`, `payment_attempts=0`; the payment_attempts schema and provider-reference lookup columns are present. Catalogue currently has 7 products, 6 published.
- Preview deployment `dpl_9gZ9mXS5hbrJMHsWUHZxt4PKBiLP` is READY at source SHA `d9fd7927c4952177f91e5dc6ee0f8f8249a39ed4`. GET `/api/checkout-status` returns HTTP 200 with `enabled=false`, `orderCreationReady=false`, `checkoutReady=false`, `canSubmitOrder=false`; Paystack and Flutterwave remain disabled.
- Vercel Preview environment metadata confirms `NEXSORA_ORDER_CREATION_READY=false`, `NEXSORA_CHECKOUT_READY=false`, and `PAYSTACK_NGN_ENABLED=false`. Secret values were not decrypted. No flags were changed.
- Audited checkout sequence: server prices catalogue lines, persists order + line snapshots + payment_attempt atomically, initializes provider checkout with the persisted `nxp-` Paystack reference, then stores the checkout URL. Reconciliation queries `payment_attempts.provider_reference`, verifies provider/amount/currency against provider API, and only then marks order paid.
- Current integration branch head `9b016b56cf8fcc5c9799887484f670511fc09347`; PR #4 remains open, mergeable, and unmerged. CI run `48949993530`, job `150554644260`: syntax/import checks and complete Node suite **82 passed, 0 failed, 0 skipped**.
- No new order/payment attempt, provider charge, email, Preview environment change, Production migration, Production deployment, or domain change was performed.
- Next gate: a genuine NEXSORA-originated Preview checkout must create an `nxp-` payment reference and matching pending order/payment_attempt before Paystack test payment. The current Preview release flags intentionally block that flow. Do not enable checkout/provider flags or Production gates without explicit release approval; standalone Paystack payment-link events may only test webhook signature handling and must not be used as reconciliation tests.

## 2026-12-12 — Paystack and Flutterwave webhook reconciliation verified

- Owner supplied the actual Paystack Preview webhook response for an existing NEXSORA order: `{"ok":true,"payment":"verified","duplicate":true,"orderId":"417d5ee6-62e8-4735-945a-3abc6c372a0b"}`. This confirms signature/handler acceptance, provider payment verification, and idempotent duplicate handling for the existing order. No second payment or new order was required.
- Flutterwave's existing Test Mode order `NX-20261212-7931A6B0F0` was already confirmed paid, with one successful payment attempt; a repeat webhook was observed in Preview runtime logs as `duplicate:true`. The concurrency regression fix distinguishes same-transaction duplicate delivery from a conflicting transaction ID.
- Paystack and Flutterwave sandbox checkout and webhook reconciliation scenarios are therefore verified on Preview for the tested cases. This does not certify Live Mode, settlement, refunds, chargebacks, or Production readiness.
- Latest engineering Preview deployment: `dpl_BMxHVPu8S2YhCN365uqmZzZnHVc7`, READY, branch `engineering/preview-sandbox-checkout`, source SHA `a5e3930472e90aeb512b938712753ea9c059aec3`; URL: https://nexsora-storefront-hpaede1t0-nexora-apparel.vercel.app.
- GitHub Actions push validation run `49022769901` (run #645) for the same source SHA completed SUCCESS. Pull-request-event lookup returned no run; the successful push run is the recorded CI evidence.
- PR #4 remains open/unmerged. Its description contains obsolete earlier webhook instructions and deployment details and must be reconciled with the current Preview evidence before release review.
- PR #5 remains draft and scoped to Preview-only Paystack sandbox checkout. It is not approved for merge.
- No Production deployment, domain/DNS change, Production database migration/import, Live payment activation, checkout release switch, email sending, or PR merge occurred.
- Next: reconcile PR #4's stale description and compare the PR head/base commits against the verified engineering Preview branch; inspect all release gates before any merge or Production action. Keep Production fail-closed.


## 2026-12-13 — Development integration and database isolation verified

- Reconciled PR #4 description with current Preview evidence; PR #4 was squash-merged into `development/storefront-build` only. Merge commit: `cc1d3ddbe49c14bdc75e9a19b3250d41a2facad1`. Production branch `main` was not modified.
- Development branch now contains 104 tracked source files, including the monolithic storefront, existing Store Manager, API handlers, migrations 0001–0014, and regression tests.
- GitHub Actions source validation run `49104317606` for the merge commit completed SUCCESS. API/browser syntax, relative CommonJS imports, and the complete Node.js test suite passed.
- Vercel Preview deployment `dpl_EaDhS825Hdc5CyDskWv3LiDezfzm` is READY at `https://nexsora-storefront-22q5up4zo-nexora-apparel.vercel.app`.
- Preview homepage, `/admin/`, `/api/config`, `/api/checkout-status`, `/api/products`, `/api/homepage-content`, and `/api/policies` returned HTTP 200. Admin setup status returned `initialized=true`; unauthenticated session correctly returned HTTP 401.
- Checkout remains fail-closed: `enabled=false`, `orderCreationReady=false`, `checkoutReady=false`, `canSubmitOrder=false`; Paystack and Flutterwave providers are disabled. Preview and Production release flags `NEXSORA_CHECKOUT_READY`, `NEXSORA_ORDER_CREATION_READY`, and `PAYSTACK_NGN_ENABLED` are explicitly `false`.
- Added Preview-only branch-scoped `DATABASE_URL` and `NEXSORA_DATABASE_URL` for `development/storefront-build`, pointing to isolated Neon branch `br-wandering-heart-aw72hnsu` / endpoint `ep-mute-voice-awo0sv7g`. No Production environment values or scopes were changed.
- The development Neon branch had 3 products, 1 admin, 0 orders, and 0 payment attempts before migration. Applied only additive migrations 0013 (customer phone column) and 0014 (transactional email outbox table and retry index) to this isolated Preview branch. No rows were inserted, updated, or deleted.
- Post-migration read-only checks confirmed the customer phone column, email outbox table, and retry index exist; product/admin/order/payment counts remain 3/1/0/0.
- Runtime database identity cross-check: the Preview `/api/products` endpoint returned the same two published product IDs, slugs, and names as a direct read-only query against `br-wandering-heart-aw72hnsu`. The third product in the database is unpublished. This proves the development Preview is reading its isolated branch, not Neon `main`.
- Neon `main` remains the designated Production branch. Its endpoint is reachable through Neon read-only SQL tooling, but a live Production Vercel runtime identity check remains blocked because the configured Production branch currently has only README source and no working storefront runtime.
- PR #5 remains draft and separate; its Preview-only sandbox changes and migration audit work were not merged into development.
- No Production migration, data write, deployment promotion, checkout activation, domain alias change, or Cloudflare DNS change occurred.
- Next: prepare a draft development-to-main Production source restoration PR, review its complete diff and migration plan, and keep it unmerged until Production schema/runtime gates are satisfied.


## 2026-12-13 — Production Neon schema preflight (read-only; NO-GO)

- Inspected only the Neon default `main` branch `br-sparkling-scene-aw9rrrrt` / endpoint `ep-polished-night-aw8loktb` with SELECT and PostgreSQL catalog queries. No DDL or DML was executed.
- Database reports PostgreSQL 18.7. Public schema currently contains 13 tables. Read-only counts: orders=0, payment_attempts table absent, products=0, admin_users=0, reviews=0, store_policies=0.
- Executed the read-only migration-state classifier for migrations 0005–0014. Every migration classified `not_started`; the ordered sequence also classified `not_started`. This matches the observed baseline effects through migrations 0001–0004.
- Missing postconditions include nullable `product_images.rights_source`; removal of `products_check1`; seven fulfilment/tracking columns; private supplier inventory columns and CHECK; homepage_content singleton; product variants and order-item snapshots; payment snapshots/payment_attempts and indexes/constraints; checkout_attempt_limits; customer_phone; transactional email outbox and retry index.
- Development Preview branch `br-wandering-heart-aw72hnsu` was separately verified to contain the complete 0005–0014 schema after the additive 0013/0014 changes. Its required postconditions all returned true; data counts remain 3 products, 1 admin, 0 orders, 0 payment attempts.
- Neon project has 10 active branches and no snapshots. Existing branches are in active Preview, staging, or backup use; no branch was deleted or repurposed. There is no verified disposable migration rehearsal branch available within the current free-plan branch capacity.
- The Production endpoint-to-runtime mapping is still not independently proven from a live Vercel Production request. Integration configuration metadata proves resource linkage but does not expose the effective Production connection target without decrypting secrets. Secrets were not decrypted.
- PR #6 is open, draft, mergeable, and unmerged; it proposes restoring the complete source tree to `main`. Do not merge until migration rehearsal, Production runtime identity, and release gates are resolved.
- Decision: **NO-GO for Production migration execution.** Do not run migrations 0005–0014 on Neon `main`, do not enable payments/order creation, and do not change the `shopnexsora.store` alias.


## 2026-12-13 — Ordered migration rehearsal passed on ephemeral PostgreSQL 18

- Added `scripts/test-migrations-postgres.sh` and the read-only `docs/migration-state-classifier.sql` to the development branch.
- Extended `.github/workflows/validate-storefront.yml` with a disposable PostgreSQL 18 service job for pushes to `development/storefront-build` and pull requests targeting `development/storefront-build` or `main`.
- The script pins source commit `32638a9c12957b2fe2454a94632051f4da37b1f8` and verified the Git blob IDs of all 14 migration files against the development branch before applying them.
- CI run `49105430534` (push) and run `49105433537` (PR #6) both completed SUCCESS. The ephemeral database applied migrations 0001–0014 in order, one transaction per migration.
- Synthetic legacy USD order verified migration 0011 backfill for subtotal, shipping, tax, total, and currency. Synthetic invalid supplier stock and non-array variants were rejected by their CHECK constraints.
- Read-only classifier returned `SEQUENCE|ordered migration chain|applied_and_verified`. CI output ended with `All 14 migrations and their integration postconditions passed.`
- This is a no-cost migration-chain rehearsal on ephemeral PostgreSQL 18. It does not mutate Neon and does not substitute for verifying the actual Vercel Production database endpoint or taking a restorable Neon backup before a live migration.
- Production remains NO-GO: Neon main still classifies 0005–0014 as not started; no Production DDL/DML, environment changes, deployment promotion, checkout activation, or domain changes occurred.
- PR #6 was merged into Production `main` on 2026-12-13 at `cc53cf537861eb9ad1f3201d9b872bcb9aca9ee9`; its source includes the repeatable PostgreSQL 18 migration rehearsal.


## 2026-12-13 — Production identity probe prepared, safely disabled

- Added monolithic API route `GET /api/internal/production-db-identity` and regression tests.
- The route requires all gates simultaneously: `VERCEL_ENV=production`, `VERCEL_GIT_COMMIT_REF=main`, `NEXSORA_PRODUCTION_DB_IDENTITY_DIAGNOSTIC_ENABLED=true`, a configured 32+ character bearer token, and an expected Neon endpoint ID.
- It compares the supplied bearer token using constant-time comparison, executes only `SELECT 1`, and returns only the sanitized Neon endpoint ID and expected-endpoint match result. It never returns connection strings, credentials, database rows, or PII.
- The latest Preview deployment returned HTTP 404 from this route, confirming it remains disabled outside Production.
- Source validation and the PostgreSQL 18 migration rehearsal both passed on the latest route commit: push run `49106126507`, PR #6 run `49106131218`.
- Temporary Production-only diagnostic variables were subsequently created in Vercel: the enable flag, a sensitive bearer token, and expected endpoint ID `ep-polished-night-aw8loktb`. The diagnostic has not yet been executed. No Production database schema or data has been changed.
- Remaining action: execute the one-time probe only in a controlled Production deployment after explicit release approval; until then, Production runtime identity remains unproven.


## 2026-12-13 — Store-managed social links and Preview UX reconciliation

- Work branch: `feature/store-manager-social-links`, based on Production `main`; the user's existing Preview branch and deployment are untouched.
- Added migration `0015_homepage_social_links.sql` to store social profile URLs as a validated JSONB object on the existing `homepage_content` singleton.
- Extended the existing authenticated `/api/admin/homepage` handler. Only supported HTTPS profile domains are accepted; credentials, non-HTTPS links, unrelated hosts, and oversized values are rejected. Admin changes are audit logged.
- Added Instagram, TikTok, Facebook, YouTube, X, LinkedIn, and Pinterest URL fields to Store Manager > Store settings. Empty fields hide the corresponding public footer links. No placeholder account URLs are published.
- Public homepage loads social links from the existing homepage-content endpoint and safely creates external links with `noopener noreferrer`.
- Ported the Preview's 4:5 product image cards, aligned card actions, and compact mobile WhatsApp control/footer clearance. Kept Preview-only checkout sandbox/Test Mode behavior out of Production.
- Added server-verified daily USD/NGN quote exposure for Paystack and an NGN estimate in the cart UI. Final order pricing remains server-authoritative; existing order/payment readiness gates are unchanged.
- Extended PostgreSQL 18 migration rehearsal and the read-only migration classifier through migration 0015. The original 0001–0014 migration integrity pin remains intact; migration 0015 is separately verified by postconditions.
- PR #7 was squash-merged into `main` at `b55bb9d3cfc6bfa8dbdb6ebe08975cebfe81a207`. Final CI run #724 passed source validation, the full Node.js test suite, and the PostgreSQL 18 rehearsal for all 15 migrations.
- Social links now render site-wide from owner-managed settings on the homepage, shop, product, cart, policies, FAQ, and tracking pages. The Store Manager supports Instagram, TikTok, Facebook, YouTube, X, LinkedIn, and Pinterest. Blank links stay hidden; no placeholder profile URLs are published.
- The current `main` source has not been deployed. Vercel rejected the automatic and manual Production deployment attempts with `402 payment_required` / `api-deployments-free-per-day`, retry-after 24 hours. The latest READY candidate remains deployment `dpl_Hh7opwe3no3onmoNBmrCxgYi8ZiK` at the older commit `cc53cf5`; the project's active Production deployment remains `dpl_BzZPuTyV3fvaqszi29AfNwXTh1pR`. No custom domain alias was changed.
- Production checkout and order-creation flags remain `false`; Paystack NGN and Flutterwave USD/NGN flags remain `false`. The diagnostic flag and sensitive token are configured, but the authenticated runtime probe has not yet been executed. Production DATABASE_URL is integration-managed and its decrypted value is not available through the current connector response.
- No Production DDL/DML, catalogue transfer, owner provisioning, payment activation, domain cutover, or promotion occurred. The user's current engineering Preview branch and its storefront/admin URLs remain untouched.
- Next step: after Vercel's free daily deployment limit resets, deploy the current `main` commit as a Production candidate. Execute the protected `SELECT 1` identity diagnostic and proceed only if the runtime endpoint matches `ep-polished-night-aw8loktb`. Then disable/remove the temporary diagnostic variables and redeploy; only after that run Production migrations 0005–0015, verify catalogue/admin state, and complete end-to-end checks. Keep payment gates disabled and custom-domain cutover last.


## 2026-12-19 — CJ QPS and product-media storage remediation

- Investigated the owner-reported CJ response `1600200` / `Too Many Requests, QPS limit is 1 time/1second`. Root cause: the shared CJ API client had no global pacing or provider-rate-limit retry; multiple Vercel function instances could issue concurrent requests.
- Added a Neon-backed atomic global request gate (`cj_api_request_gate`) shared across Store Manager Production and Preview runtimes. All CJ endpoint calls, including initial access-token acquisition, now reserve a slot at 1.25-second spacing. Provider QPS failures retry with bounded exponential backoff; ordinary provider errors are not retried.
- Added migration `0025_cj_api_request_gate.sql`, applied its non-destructive table creation to the existing populated Neon Preview branch `br-odd-violet-awjrhy0d`, and extended the PostgreSQL migration rehearsal and read-only schema classifier to migration 0025.
- Corrected CJ variant extraction so an empty `variants` array cannot hide a populated `variantList`.
- Confirmed the Store Manager had no Blob storage token configured. Created dedicated public Vercel Blob store `nexsora-product-media` in `iad1`, connected to project `nexsora-store-manager`; Vercel added `BLOB_READ_WRITE_TOKEN` for Production, Preview and Development. Image and video handlers use this same configured store. No existing media rows or objects were modified.
- Added tests for CJ QPS retry, shared pacing, initial token-request pacing, and the empty-variants/populated-variantList fallback. Full CI and authenticated end-to-end upload/product-variant verification remain release gates.
- The latest production deployment before this remediation remains unchanged until the Preview build and test suite pass. No checkout/payment flags, fulfilment settings, product mappings, product records, storefront styling or public domain assignments were changed.
- Public-domain audit note: a web-indexed crawl of `shopnexsora.store` returned an older Nexora-Apparel clothing catalogue and 7-day returns copy, not the current NEXSORA home-essentials storefront configuration. The crawl was dated four months earlier and could be stale; direct live verification was unavailable in this session, so treat domain content/alias alignment as an open audit item rather than a confirmed current-site defect.


## 2026-12-19 — Verification and production-release status

- GitHub Actions run `50465381951` completed successfully: all 173 Node.js tests passed; the PostgreSQL 18 rehearsal applied and verified migrations `0001`–`0025` successfully.
- PR `#25` was squash-merged into `feat/nexsora-manager-host-runtime` at commit `754bf823a7d7302efac34abff0e94bc9749d527a`.
- The merged commit built successfully as Vercel Preview deployment `dpl_3mdvDcrMSz74sVyiiQhyjGid13aF` (`READY`). The stable manager alias still points to the previous Production deployment `dpl_7AdhxCFUhY6k2tYpcWm6339g26Yy` until a new Production deployment is created.
- Attempted the authorized Production deployment. Vercel rejected the API request with HTTP 402 `payment_required`, resource `api-deployments-free-per-day`, and `retryAfter=86400`. The Vercel CLI is not installed in the available runtime and no CLI authentication is available, so there is no safe CLI fallback. No paid plan change was made. Production release is blocked until Vercel's daily deployment quota resets or the account owner resolves the quota.
- The Vercel Blob store is active, has no quota-exceeded flag, and is configured for the manager project's Production, Preview and Development environments. The new Preview deployment includes the storage configuration; the old Production deployment cannot use newly added environment variables until it is redeployed.
- Read-only Cloudflare DNS audit: `shopnexsora.store` apex A record points to Vercel `76.76.21.21`; `www` CNAME points to the apex; the apex and `www` Vercel aliases are verified. Cloudflare MX/SPF/DKIM/DMARC and Resend notification records remain present and were not changed.
- Live public homepage audit: `shopnexsora.store` currently serves the intended NEXSORA everyday-essentials landing page, but it is explicitly marked `COMING SOON` and states that products/pricing/delivery will be published before orders open. This is consistent with checkout/payment flags remaining disabled; it is not the Store Manager error.
- Authenticated end-to-end CJ variant loading and image/video upload still require a browser session. The stable Production manager URL has not yet received the fix because the deployment quota blocked the release.

## 2026-12-19 — Product-specific CJ freight display

- Updated the Store Manager product editor so Refresh Freight requests a quote for the exact open NEXSORA product and its selected CJ variant mapping, scoped to the currently selected destination country in the CJ catalogue destination selector.
- Saved-quote lookup now applies the same destination filter, so the product card does not display freight options for unrelated destination markets.
- This replaces the previous default behavior that requested all nine supported destinations for every product mapping.
- No customer delivery charge, storefront price, checkout/payment gate, supplier order, or fulfilment policy was changed. Freight remains an internal supplier-cost reference.
- Commit: 99cef8b0b176fd00a003ed4909230886c3a62eef. PR #26 opened against feat/nexsora-manager-host-runtime: https://github.com/Nexora-Apparel/nexsora-storefront/pull/26.
- Validation/deployment status: GitHub Actions workflow run was not yet returned for this commit; PR remains open and unmerged. Do not treat the change as live in the stable Store Manager until CI passes, the PR is merged, and a Vercel deployment is READY.


## 2026-12-19 — Product-specific CJ freight release status

- PR #26 successfully squash-merged into `feat/nexsora-manager-host-runtime`.
- Merge commit: `7977815e6bf1131e260955a6c6034c543f2700ef`.
- Merged behavior: Refresh Freight requests only the currently selected destination for the exact product and CJ variant mapping; saved quote loading uses the same product, mapping, and destination filters. This removes the previous all-nine-destinations behavior.
- Production deployment was attempted immediately after merge and rejected by Vercel HTTP 402 `payment_required`, resource `api-deployments-free-per-day`, retry-after 86400 seconds. No deployment was created; stable manager hostname still serves the prior build.
- No Vercel plan, billing, team, environment, domain, or security setting was changed. Runtime/CLI fallback is unavailable in this session.
- CI status for this change has no GitHub Actions run. Vercel's storefront and manager checks report deployment build-rate-limit failures, not application test results. The code is merged but not yet production-verified.
- No storefront pricing, free customer delivery, checkout/payment settings, supplier orders, or fulfilment policies changed.


## 2026-12-19 — CJ API-shop connection implementation for the water dispenser

- CJ official API documentation confirms custom websites are supported through an API-type shop. The previous inventory-sync error was specific to the inventory-sync-detail endpoint, whose supported platform list excludes API shops; it does not mean API-shop product connections are unsupported.
- Confirmed NEXSORA CJ shop ID `2612140147420645500`, China area ID `1`, and the product-specific CJPacket SP Sensitive freight option.
- Added a tightly allowlisted owner-only Store Manager operation to register the existing water dispenser product and its two store variants with CJ, create the exact CJ variant links, read them back, and verify that the old oil-sprayer product does not retain this dispenser connection.
- Exact product and variant IDs are hard-coded into the guarded integration helper. The operation refuses conflicting CJ connection rows and does not auto-approve internal mappings.
- The operation uses the existing server-side `CJ_API_KEY`; no credentials are exposed. It does not create supplier orders, make payments, publish products, or change storefront prices/delivery.
- Added a Store Manager action and tests for payload construction, exact variant identity and connection read-back validation.
- PR #27: https://github.com/Nexora-Apparel/nexsora-storefront/pull/27
- Branch: `feat/cj-api-store-product-connection`; latest commit: `36b29faa6c47f9f5827da760a38983dd28d385f2`.
- GitHub Actions run `50483915320`: syntax/import validation and full Node.js test suite passed; PostgreSQL 18 migration rehearsal still running at time of ledger update.
- Vercel checks are currently reporting the team's existing daily build-rate limit. Do not claim the Store Manager action is live until a Preview deployment reaches READY.
- After deployment, owner must use the new one-click action in the existing product editor. The endpoint then performs the CJ API mutations and verifies both links. CJ API-shop inventory push remains unsupported by CJ's documented inventory-sync-detail endpoint; stock will continue to be refreshed into NEXSORA's own database.


## 2026-12-19 — CJ API product registration and native connection blocker

- PR #27 was squash-merged into `feat/nexsora-manager-host-runtime` at `711e20532553a4eba4e9d5e05e8c120d41db65fc`.
- The merged implementation adds an owner-only Store Manager action and API handler for the exact dispenser product. It registers the NEXSORA store product and its two variants with CJ, verifies the live CJ product/variant IDs, SKUs and supplier costs, creates the exact connection, reads it back, and checks oil-sprayer separation. It does not create supplier orders or payments and does not auto-approve internal mappings.
- Latest GitHub Actions run `50484093926` completed successfully: syntax checks, browser checks, relative-import validation, full 178-test suite, and PostgreSQL 18 migration rehearsal for migrations `0001`–`0025` all passed. A missing helper export was caught by CI and fixed before merge.
- Direct CJ connector attempt to create the native product connection returned `Shop Product not exists` (request ID `00ce12d2f9db4475ac0d64c90fc471bd`). This confirms the CJ API shop requires the NEXSORA store product and variants to be registered first using CJ `saveProduct` and `saveVariantBatch` endpoints. The merged server-side workflow implements that prerequisite.
- Read-after-failure checks: CJ native connection list returned zero rows for both the dispenser product ID and the old oil-sprayer product ID. No partial connection was created.
- Vercel Preview deployment attempt for the merged implementation was rejected with HTTP 402 `payment_required`, resource `api-deployments-free-per-day`, retry-after 86400 seconds. The Vercel CLI is not installed in the available runtime, so no CLI fallback exists. No plan upgrade or billing setting was changed.
- An earlier Preview deployment `dpl_GtcThhk9e6ByqDidjghGY3AadftN` included the API route and returned HTTP 405 for GET (the endpoint correctly requires POST); it predates the final UI action and live supplier preflight, so it is not considered the completed deployment.
- Current operational state: internal NEXSORA mappings remain pending; CJ native connection remains uncreated; both product connection lists are empty. Do not mark the dispenser connected until the merged code is deployed, the owner-only registration action runs successfully, and the exact two CJ connections are read back.
- CJ's inventory-sync-detail API explicitly excludes API-type stores. Continue using NEXSORA's server-side stock refresh and manual fulfilment workflow; do not claim CJ automatic inventory push is available for this shop type.



## 2026-12-19 — CJ controls across all product editors and generic product registration

- Removed the product-ID allowlist from the CJ native connection helper and endpoint. Registration now derives the CJ product ID/SKU from the exact saved variant mappings for the selected NEXSORA product.
- The owner-only handler requires a complete one-to-one mapping for every NEXSORA variant, a single CJ supplier product, consistent supplier identity, live CJ product/variant IDs and SKUs, and matching supplier costs before any CJ shop registration or connection mutation.
- CJ product and variant registration payloads now use the selected NEXSORA product and its actual variant set. Existing connection read-back is validated against the dynamically selected CJ product ID.
- Product editor now reveals the CJ connection panel in both create and edit flows. After a new product is saved, the editor reopens on that product so its CJ mappings can be configured without searching for it again.
- The generic native connection workflow currently supports China-origin connections using the previously verified `CJPacket SP Sensitive` logistics and `defaultArea=1`. Non-China origin registrations are deliberately rejected until their CJ area/logistics identifiers are verified; the stock refresh and destination-specific freight controls remain independent and appear after mappings are saved.
- A product must have a primary image and at least one explicit NEXSORA variant before native CJ registration. Products without variants must add an option before linking.
- Tests were rewritten to cover arbitrary NEXSORA product/variant IDs, live CJ supplier identity/cost matching, and dynamic CJ product connection read-back.
- Changes are isolated on branch `feat/cj-connect-all-products` pending CI and review. Do not claim this is live until PR checks pass, the change is merged, and the manager deployment is READY.



### Follow-up — CJ all-product editor release status
- PR #29 was squash-merged into `feat/nexsora-manager-host-runtime`; merge commit `5ba4226a9a9f5a8e0fec0371661f789c3db4a2a0`.
- GitHub Actions run `50499493918` completed successfully: API/handler syntax, browser module syntax, relative import validation, full Node.js test suite, and PostgreSQL 18 rehearsal of migrations 0001–0025 all passed. The run was against the immediately preceding source head; the final post-run UI-only change keeps the disabled registration placeholder visible before mappings are saved.
- The Vercel manager project has not created a deployment for the merge commit. Its latest deployment context still points at the previous production deployment, and earlier Vercel checks on this PR reported the team's existing daily build-rate limit. No billing upgrade was made.
- Code is merged but not yet live in Store Manager. Do not claim the all-product controls are available in the live UI until a READY deployment for merge commit `5ba4226a9a9f5a8e0fec0371661f789c3db4a2a0` is verified.
- Generic native registration is intentionally restricted to China-origin logistics until the CJ area/logistics identifiers for other warehouse origins are verified. Stock and destination freight actions remain product-specific after exact mappings are saved.


## 2026-12-19 — CJ registration for products without explicit variants

- Root cause of `nexsora_product_variants_required`: the generic CJ registration handler rejected any NEXSORA product whose JSON `variants` array was empty, even when a single exact CJ supplier mapping already existed.
- Added a deterministic implicit default option for variantless products. The NEXSORA product UUID is used as the stable platform-variant UUID; display label is `Default`; the product SKU is reused where available.
- A variantless product is accepted only when exactly one active CJ mapping exists and it identifies one exact supplier product, supplier variant ID/SKU, live supplier cost, and pending/verified mapping state. Ambiguous or missing mappings remain blocked.
- Existing explicit multi-variant products retain strict one-to-one mapping checks. Live CJ product/variant identity and supplier-cost checks, origin guard, conflict detection, idempotent existing-connection handling, and read-after-write verification remain in place.
- Added regression tests for the implicit default option, single mapping requirement, and ambiguity rejection.
- The garment steamer currently has exactly one mapping, no explicit NEXSORA variants, and a US warehouse origin. The new default-option path addresses the reported variants-required failure, but the current native-connection handler still deliberately rejects non-China origins because its area/logistics configuration is China-specific. Do not mark garment-steamer registration complete until a US-origin logistics route is validated and a live CJ connection is read back.
- Branch: `fix/cj-default-product-registration`. CI, review, merge, and Preview deployment are pending.

- Follow-up hardening: mapping normalization now uses the original variantless product shape (not its synthetic default-variant payload), avoiding a false exact-mapping rejection.
- After CJ read-back verification, the implicit default platform variant ID is persisted into `product_supplier_mappings.store_variant_id`; the handler verifies the database write before returning success.
- Added origin-aware native connection defaults for verified CN (area 1, `CJPacket SP Sensitive`) and US (area 2, `USPS+`). US route was checked live for the steamer's 397g ELECTRONIC/OVERSIZE profile from US to US (3–7 days). Other origins remain explicitly blocked until a route is verified.
- The garment steamer's mapped green US variant is present in CJ US warehouse inventory; the US origin no longer needs to be coerced to CN.

- Final verification: PR #30 merged as `165ee0bbbc5c146f6cdf7018e2681a35859ec6fd`.
- GitHub Actions run `50507815226` completed successfully: full Node.js tests, API/browser syntax, relative imports, and PostgreSQL 18 migration rehearsal all passed.
- Deployment remains blocked by Vercel's free daily deployment limit (Vercel bot reported `api-deployments-free-per-day`, retry after 24 hours). Do not claim the new handler is live until a READY deployment for the merge commit is verified.
- Garment-steamer CJ connection remains unregistered pending deployment and an authenticated owner-triggered registration/read-back test. No credentials or manual login session were available to the automation.


## Production launch reconciliation — 2026-12-19

- Production Neon main is now the shared database for the Storefront and Store Manager production runtimes. The Manager production `DATABASE_URL` was updated only after verifying the target branch and database identity.
- Production catalogue/reference data now includes 8 products (6 drafts, 2 archived), 10 image metadata rows, 6 CJ mapping rows, 10 unexpired CJ shipping quotes, and 5 published policies. No orders, payment attempts, or customer data were copied.
- Read-only migration classifier confirms migrations 0005–0026 and the ordered sequence are `applied_and_verified` on Production main.
- Live Manager checks: `/admin/`, manager CSS/JS, and setup-status return 200; unauthenticated session and protected admin routes return 401. Public products returns an empty catalogue; public policies returns the published policies; checkout status remains disabled.
- Custom domain `shopnexsora.store` remains verified on the correct Storefront project, but currently serves an older coming-soon deployment. Its `/api/products` and `/shipping` routes return 404. Do not change DNS or assign the domain to another project.
- Corrected shared `vercel.json`: removed the root rewrite to the manager and removed the global noindex header. The public storefront stays at `/`; the private manager interface is served at `/admin/` on its isolated host. The admin HTML retains its own noindex meta tag.
- Latest production audit: `docs/production-launch-audit-2026-12-19.md`. Store Manager rollout record: `docs/store-manager-isolated-host-rollout.md`.
- Latest known CI run before the audit-document-only update: `50538492189`; Node/syntax/import checks passed and PostgreSQL 18 migration rehearsal was still running at last inspection. The newest audit-document commit will trigger another run.
- Vercel Preview/Production builds are blocked by the free account's build-rate limit. No upgrade, domain reassignment, checkout activation, or repeat deployment attempt was made.
- Product launch remains NO-GO: no published products; all 10 images lack verified commercial-use rights; steamer has only $0.99 gross headroom before payment fees after current US shipping; water dispenser is factory-sourcing only with zero CJ-owned stock; three supplier mappings are pending; Paystack USD settlement is unverified.
- No customer order, payment attempt, supplier order, or supplier payment was created.


- Follow-up correction: normalized the factory-sourced 1–14 day Shipping & Delivery sentence so the prefix appears once; verified the Production policy row after correction.
- Migration 0026 now prevents the duplicated factory-shipping phrase and the PostgreSQL rehearsal pins the exact current migration blob.
- CI run `50538734785` passed Node tests, syntax/import checks, and the full PostgreSQL 18 migration rehearsal for migrations 0001–0026.
- Payment configuration audit: Paystack is configured for NGN only; Flutterwave USD/NGN flags remain disabled. The Storefront Production deployment returns a configured live Paystack public key, but checkout/order creation remain fail-closed. Paystack's current Nigeria USD settlement requirements are documented in the production audit.


## 2026-12-20 — Homepage hero and release revalidation

- Owner confirmed the homepage hero image upload and live display are working. Production `/api/homepage-content` returns a populated hero JPEG URL and populated Home, Lifestyle and Personal Care collection image URLs. The hero frame CSS is now `aspect-ratio: 1168 / 784` on desktop, tablet and mobile; collection image dimensions were not changed.
- PR #34 was merged to main at `2a261fe446c278864365e4ab7ca9ef4062f71ce2`; storefront Production deployment `dpl_CkDuZpKU7Cx2A9a8CZN3Mt98yPTB` reached READY and the apex alias was reassigned to it. Live CSS fetch confirms the requested ratio.
- Main domain checks: `/`, `/api/homepage-content`, `/api/products`, and `/api/checkout-status` return HTTP 200; `www` redirects to apex. Production checkout remains disabled (`enabled=false`, `orderCreationReady=false`, `checkoutReady=false`, `canSubmitOrder=false`).
- PR #31 head `2f33e37206ba132293ef45ae15a046bc3917ef27` has successful GitHub Actions run `50539008649`, but there is no Vercel Preview deployment for that exact commit. A new Preview deployment request for the Storefront and Store Manager projects was rejected by Vercel HTTP 402 `api-deployments-free-per-day`, retry after 86400 seconds. No paid-plan, billing or domain setting was changed. PR #31 remains draft / NO-GO.
- Production Store Manager `/admin/` returns HTTP 200; unauthenticated session returns HTTP 401 as expected. Existing CJ API routes are present and protected. The new generic registration route `/api/admin/cj/store-connection` returns 404 in the current Production Manager, confirming the registration workflow on PR #31 is not yet deployed. Owner-authenticated registration/read-back remains pending.
- Read-only Production Neon audit on `br-sparkling-scene-aw9rrrrt`: six products are published and exposed publicly. All six have null product-level `image_rights_verified_at`; all 10 product-image rows have null `rights_verified_at`. Heatless Satin Curling Rod and Electric Makeup Brush Cleaner have no active CJ mapping. Oil Dispenser has two pending mappings and zero CJ-owned stock (factory stock only); Motion-Sensor Cabinet Light has one pending mapping, zero CJ stock and no current US quote. Water Dispenser has two verified mappings but zero CJ-owned US stock (factory stock is China-origin); US freight is $8.25 / 7–13 days. Garment Steamer has one verified US mapping, 917 CJ-owned US units, and current US freight $10.29 / 3–7 days; product-level shipping verification timestamp is null.
- No product publication, pricing, supplier mapping, inventory, payment, or order data was changed during this audit. No order or supplier purchase was created. Do not enable checkout or treat the full catalogue as dispatch-ready until image rights, mappings, CJ-owned stock, current freight and unit economics are validated.
- PR #31 received a revalidation comment recording CI, live route checks, the Vercel quota block, and the read-only catalogue readiness findings.

### Next steps
1. When the Vercel daily build quota resets, deploy PR #31 head to Preview for both projects; validate all customer routes and the new CJ registration route.
2. Owner signs in to the Preview Store Manager and runs registration only for a product with exact mapped variants and verified origin logistics; read back the CJ connection IDs before marking connected.
3. Resolve the published catalogue's image-rights and supplier readiness gaps. Do not represent factory stock as warehouse stock; do not publish products with missing mappings or non-dispatchable stock.
4. Keep Production checkout disabled until provider permissions, settlement, webhook delivery, shipping, taxes and pricing checks pass.


## 2026-12-20 — CJ mapping approval failure: dispatchable stock guard

- Reproduced the affected Motion-Sensor Cabinet Light mapping identity from Production read-only records: mapping `ba24e53f-87df-45e0-b255-226ea744e984`, product `e31a0857-47cc-4c12-abf9-c00dd772d596`, CJ variant `2509290831161602000`.
- CJ live inventory confirms China-origin stock only: 0 CJ-owned units and 5,576 factory units. Factory quantity must not be counted as dispatchable CJ warehouse stock.
- Preview database snapshot also shows inventory checked 2026-12-16 and stored US freight quotes expired 2026-12-17. Approval eligibility therefore fails on freshness/freight as well as dispatchable stock.
- Fixed approval preflight and atomic write-time SQL to require positive CJ-owned inventory only. Added a regression test proving factory stock cannot satisfy the guard.
- Commits: `120efd53ff5017721527c206fd66e670247180f1` (handler), `422434f186d28be1b8954ecd94f7ded0e4f9c817` (test), `ecba6db863be535e06be8ffb9295caa2829c6674` (audit update).
- Current branch continues from `feat/nexsora-manager-host-runtime`; CI and Preview deployment for the latest head must be checked before any Production promotion.
- No Production mapping was approved, no supplier order/draft was created, and no payment was made. Keep checkout disabled.


## 2026-12-20 — CJ factory-stock eligibility policy correction

- Owner clarified that stock reported by CJ in either its own warehouse or its factory is considered available for fulfilment by NEXSORA.
- Updated `lib/handlers/admin/cj/mapping-approval.js`: approval now accepts positive combined CJ-warehouse plus factory inventory, while still requiring a fresh inventory check (maximum age six hours), a valid mapping and an unexpired destination freight quote.
- Atomic write-time eligibility uses the same combined stock rule, preventing preflight/write-time policy drift.
- Audit metadata now records the reported stock source as `cj_warehouse`, `factory`, or `cj_warehouse_and_factory`, as well as combined reported quantity.
- Updated `tests/cj-audit-atomicity.test.js` to assert that positive factory stock qualifies.
- Commits: `8f9b66338557c701a26e2f9bb148c268010078a2` (handler) and `93e1abe17d1e387558e698a979cd4b44692aafab` (regression test).
- Preview deployment `dpl_46n5osWkSHQw4si9Hr9Kr6UfomUj` reached READY for prior commit `1a3adb19b7ecb4fa623436f431856fd56fb8b1f7`; it does not contain these two latest commits and is not evidence of this policy change being deployed.
- The new code requires a fresh Preview deployment and CI run. No Production data was changed, no supplier order or payment was created, and checkout remains disabled.


## 2026-12-20 — Preview deployment and CJ eligibility revalidation

- Store Manager Preview deployment `dpl_bsXb5iwsQ6tuSuE7NaJzuGeJQTgw` is READY for branch `feat/nexsora-manager-host-runtime`, exact commit `5098363a2178d8045eee119d6f5c9e7a7cc853b8`. Build logs confirm cloning that commit and successful deployment completion.
- Preview `/admin/` returns HTTP 200 and serves the isolated private owner login interface. No owner credentials or session were used.
- GitHub Actions run `50659766441` (Storefront source validation) completed successfully. The combined commit status separately reports the Manager Vercel check successful; the Storefront Vercel check still reports the free-tier build-rate-limit failure.
- Re-read the Preview database schema and mapping. The Motion-Sensor Cabinet Light mapping remains pending; its stored inventory snapshot was stale before this refresh.
- Fresh live CJ lookup for exact variant `2509290831161602000`: 0 CJ-owned warehouse units, 5,576 factory units, 5,576 total, China Warehouse / CN. Factory stock remains explicitly distinguished from CJ-owned warehouse stock.
- Refreshed the Preview mapping inventory snapshot at `2026-12-20T18:44:04.807Z`, preserving warehouse=0, factory=5,576 and total=5,576. Added an audit event. Production was not touched.
- Fresh live CJ CN→US freight calculation for the mapped 220g BATTERY + HAVE_MAGNETISM product returned a current selected recommendation of YunExpress Sensitive at USD 9.05, estimated 4–7 days. Persisted this quote to Preview with a 24-hour expiry and added an audit event. A lower-priced CJPacket SP Sensitive option also returned at USD 7.37 / 7–13 days, but the persisted recommended quote is the balanced/fastest YunExpress option.
- Read-only eligibility preflight now returns true: supplier cost present (430 cents), positive combined warehouse/factory inventory, inventory timestamp within six hours, and unexpired US destination quote. Mapping remains `pending`; no approval mutation was performed.
- Approval endpoint execution still requires an authenticated owner session. The unauthenticated static page check is not an authenticated workflow test. Do not mark approval end-to-end tested until an owner-authorized Preview session executes it and the mapping/audit read-back is checked.
- No supplier order, order draft, supplier payment, customer payment, or Production mutation was created. Checkout remains disabled.
- Store Manager Preview URL: https://nexsora-store-manager-4w7fnvihk-nexora-apparel.vercel.app/admin/


## 2026-12-20 — Preview runtime smoke tests and complete CI gate

- Verified deployed Preview routes on `dpl_bsXb5iwsQ6tuSuE7NaJzuGeJQTgw`: `/admin/` HTTP 200; `/api/admin/auth/session` returns 401 unauthenticated; `/api/admin/auth/setup-status` returns 200 with `initialized:true`; approval endpoint rejects GET with 405 and `Allow: POST`.
- Preview public `/api/products` returns six active catalogue records from the isolated Preview environment. This is Preview-only evidence and must not be described as Production publication. Preview `/api/checkout-status` confirms `enabled:false`, `orderCreationReady:false`, `checkoutReady:false`, and `canSubmitOrder:false`.
- Updated `.github/workflows/validate-storefront.yml` so pushes to `feat/nexsora-manager-host-runtime` also run the PostgreSQL migration rehearsal rather than skipping it.
- Workflow run `50665955905` on commit `e989485b1d28cd9f2e5c674d0e02c3db53e55fca`: `syntax` passed (including complete Node.js test suite); `migration-postgres` passed (migrations 0001–0026 rehearsed on ephemeral PostgreSQL 18). Both job conclusions are success.
- Authenticated owner approval remains untested because no owner session was supplied. The CJ mapping remains pending; do not bypass login or mutate approval state without authenticated owner action.
- Storefront Vercel build-rate-limit status remains a separate deployment blocker. No Production deployment, Production DB write, supplier order/draft, or payment. Checkout remains disabled.
