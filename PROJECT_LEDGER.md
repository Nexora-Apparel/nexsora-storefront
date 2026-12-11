# NEXSORA Storefront — Project Ledger

Updated: 2026-12-09
Repository: `Nexora-Apparel/nexsora-storefront`
Active branch: `development/storefront-build`
Production domain: `https://nexsora-storefront.vercel.app`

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
- Preview URL: `https://nexsora-storefront-4tlqfef40-nexora-apparel.vercel.app`.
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
- Preview URL: `https://nexsora-storefront-4kuyr7hio-nexora-apparel.vercel.app`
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
- Preview URL: https://nexsora-storefront-gsq8p9t08-nexora-apparel.vercel.app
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
- Latest Vercel Preview deployment discovered for the working branch: `dpl_Ef24dHvyastvy56gbBXzrZ3E2D5M`, state READY, source commit `11e3d38c4ce7f4efc27b811f9df93f70ffc1640f`, preview URL `https://nexsora-storefront-pyhcqbr2o-nexora-apparel.vercel.app`.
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
- The latest READY Preview deployment found during verification is `dpl_9ojmk1xAfq8oDYQjbEpbkkVvQrDd`, source commit `3dd3aaf60ca1587e38398beaa0e742765fd20535`, URL `https://nexsora-storefront-hmpscrwpd-nexora-apparel.vercel.app`. It includes the sequential product-editor/API changes. The migration-file correction is documentation/schema-only and does not change deployed runtime code.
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
- Runtime smoke checks against the latest available READY Preview deployment `https://nexsora-storefront-7wu318ato-nexora-apparel.vercel.app` returned HTTP 200 for `/`, `/shop/`, `/product/?slug=portable-mini-garment-steamer`, `/cart/`, `/policies/`, `/faq/`, and `/admin`.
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
- Latest Preview deployment: `dpl_BLX48jSQDCXhAtwfrMTVonTeNFX9`, READY, URL `https://nexsora-storefront-nmojkn60j-nexora-apparel.vercel.app`, commit `dfcf26218108063f13d787993e60c4785d227235`.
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
- Vercel Preview deployments for both source commits are READY: `dpl_AHCWjZfRpPx7QxCwdxRxFfsPVF33` for the shop-card logic and `dpl_EjD6DJDH3J2r4UXunKoUBj3C7tJU` for the styling. Current Preview URL: `https://nexsora-storefront-7azaf6ani-nexora-apparel.vercel.app`.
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

- A fresh Preview deployment of branch HEAD `4f4834c1cd81d5db78538d7e5d747b16e93da4fd` completed successfully as deployment `dpl_3LuR39mLyDKupDXsfFviFh1ag6sW` at `https://nexsora-storefront-8wgkk7lxd-nexora-apparel.vercel.app`.
- Live verification confirmed the existing homepage section order and navigation remained intact, with the four configurable image elements added inside the existing hero and collection visual containers. The Store settings admin page contains the Homepage images panel and four upload slots.
- Runtime GET `/api/homepage-content` initially failed with `FUNCTION_INVOCATION_FAILED`; Vercel logs identified `Cannot find module '../../admin-products'` from `lib/handlers/homepage.js`.
- Corrected the shared helper import to `../admin-products` in commit `33b6f2593b7813c33a380cc12a8ac7cffef5478d`. GitHub Actions run lookup immediately after push had no run yet; CI is pending confirmation.
- The broken Preview deployment is not considered usable. A new Preview deployment of the import correction must be created after CI validation, then verify public API response, unauthenticated admin GET denial, authenticated admin upload, image persistence, and mobile/desktop rendering.
- No homepage image has been uploaded. Production website and Production database remain unchanged.


### Homepage media Preview redeployment and smoke-test result — 2026-12-09

- Corrected the homepage handler import from `../../admin-products` to `../admin-products` (the shared module is `lib/admin-products.js`). Source commit: `33b6f2593b7813c33a380cc12a8ac7cffef5478d`.
- GitHub Actions validation run #146 / `48394263778`: SUCCESS.
- Updated ledger commit `128e62c07fdf0593f5562009676301013fffac18` was deployed to Preview as `dpl_CpcsCHAzokn8LCYMv1quwoGai12F`, READY. Preview URL: `https://nexsora-storefront-5cauq6v4i-nexora-apparel.vercel.app`.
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
- The last successful Preview deployment remains `dpl_CpcsCHAzokn8LCYMv1quwoGai12F` / `https://nexsora-storefront-5cauq6v4i-nexora-apparel.vercel.app`, running commit `128e62c07fdf0593f5562009676301013fffac18`. Public homepage API and unauthenticated admin-denial smoke tests passed on that deployment. It predates the 3 MB upload-limit adjustment.
- No CLI deployment fallback is available in this workspace. Billing/plan settings were not changed. Production remains untouched.


### Custom domain Cloudflare/Vercel connection investigation — 2026-12-09

- Confirmed Cloudflare zone `shopnexsora.store` is already active in the connected Cloudflare account; assigned authoritative nameservers are `laura.ns.cloudflare.com` and `matias.ns.cloudflare.com`. No nameserver changes were required.
- Existing Cloudflare website DNS is DNS-only: apex A `76.76.21.21`, `www` CNAME to apex. Existing Cloudflare MX, SPF, DKIM and Google verification TXT records were preserved. SSL mode is `Full` with active certificate status.
- Public domain currently returns an older NEXORA-APPAREL storefront, not the new NEXSORA storefront.
- Added `shopnexsora.store` to Vercel project `nexsora-storefront` (project `prj_8eGjTuUfOBQ91s7Czl5IaSOlTGq8`), but Vercel reports `verified=false` and requires TXT `_vercel.shopnexsora.store = vc-domain-verify=shopnexsora.store,21657472573fce641b97`.
- Created the required TXT record in Cloudflare (record ID `3beec4f35653423cb8d938c09ae84908`).
- Vercel verification returned `existing_project_domain`: the domain is already attached to a different Vercel project/account. The connected Vercel team exposes only the new project and cannot inspect/remove the other assignment. No DNS records were changed except adding the verification TXT; no email records, nameservers, or production deployment were changed.
- Next requirement: release/remove `shopnexsora.store` from its previous Vercel project/account (or obtain a Vercel domain move approval/token), then retry verification for the new project. After apex verifies, attach `www.shopnexsora.store` as a 308 redirect to the apex. Keep website records DNS-only during Vercel verification; do not orange-cloud proxy until origin certificate/domain checks pass.
- Current working new-store Preview remains `https://nexsora-storefront-5cauq6v4i-nexora-apparel.vercel.app`. The custom domain has not been switched successfully.


### Vercel-generated domain connectivity diagnosis — 2026-12-09

- Confirmed the Vercel project `nexsora-storefront` is accessible and its latest development-branch deployment `dpl_B1yGqshrJF6XpWn8z1zpPUYF1zWs` is READY at `https://nexsora-storefront-9kzys3y43-nexora-apparel.vercel.app` (commit `d7b02b5bd5edeb13d265d511e9c1bd6e54aaf58d`).
- Direct Vercel fetch of that latest Preview URL returned HTTP 200 and served the current storefront HTML.
- The project’s stable Vercel hostname `https://nexsora-storefront.vercel.app` also returned HTTP 200, but its served HTML is an older placeholder/coming-soon page, not the current storefront. The project currently reports `live=false`; the latest development deployment has `target=null` (Preview), so it has not been promoted to the stable Production hostname.
- No domain assignment, production deployment, branch setting, DNS record, payment configuration, or database setting was changed during this diagnosis.
- Next: keep the latest Preview URL as the current working review link. Before moving the stable `nexsora-storefront.vercel.app` hostname to the current storefront, confirm the intended production promotion and complete the outstanding production release gates; do not change unrelated custom-domain records.


### Preview-versus-Production release audit — 2026-12-09

- Read-only Vercel audit confirms latest Preview deployment `dpl_B1yGqshrJF6XpWn8z1zpPUYF1zWs` is READY at `https://nexsora-storefront-9kzys3y43-nexora-apparel.vercel.app`, commit `d7b02b5bd5edeb13d265d511e9c1bd6e54aaf58d`. Project reports `live=false`; latest development deployment has no Production target. Latest Production-targeted deployment remains the original `main` commit `8d93508c20dd87a1a643206d1c9c55ea727e22df`.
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
- Preview deployment URL: `https://nexsora-storefront-br9yqgcoa-nexora-apparel.vercel.app/policies/`.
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


---

## 2026-12-10 — Dual-provider checkout foundation (feature branch)

- Active branch: `feat/flutterwave-checkout-foundation`; base: `development/storefront-build`.
- Added a cart payment-method dialog with provider availability from `GET /api/checkout-status?country=XX`. Paystack is fixed to NGN; Flutterwave defaults to USD when the server returns USD as enabled and exposes NGN only when enabled. Location changes recommendation, not customer choice.
- The dialog is informational only. Its final payment action remains disabled. Its country selector is currently a temporary chooser value and must be replaced by the verified delivery country from the shipping-address flow before real checkout.
- Added server-only provider adapter helpers in `lib/payments/provider-adapters.js`: Paystack NGN and Flutterwave USD/NGN hosted initialization, provider-side verification, and webhook signature helpers. References follow Paystack's allowed character set.
- Added adapter tests covering provider initialization, currency/release gates, exact amount/currency/reference checks, transaction ID mismatch, and webhook signature validation.
- GitHub Actions validation run `48556277843` passed source syntax, relative-import checks, and the complete test command after correcting the provider reference format. Earlier run `48556194149` failed three adapter tests because generated/test references contained underscores; the implementation and fixtures were corrected and the later run passed.
- Payment schema migration is stored at canonical path `database/migrations/0011_dual_payment_providers.sql`. The duplicate file under the noncanonical `db/migrations/` path was removed. Preview-only schema status and production isolation remain as documented in the payment architecture document.
- Latest verified test commit at time of this entry: `0038eaaac079192f624f7ac27252013ef8e4c176`. Subsequent adapter hardening adds Flutterwave transaction-ID response matching and its negative test; a fresh CI run is pending.
- Not implemented yet: customer order-creation endpoint, server-authoritative shipping/tax/FX calculation, pending-order transaction boundary, payment-attempt persistence and idempotency flow, provider callbacks, webhook HTTP routes, admin payment display, and end-to-end sandbox tests.
- No live keys were added. No live payment can be initiated. Production remains untouched.


### 2026-12-10 — Authoritative cart pricing core

- Added `lib/payments/order-pricing.js` to validate product/variant UUIDs and quantities, reject duplicate lines, verify published and in-stock catalogue records, and recalculate prices and subtotal exclusively from server catalogue rows.
- Added six pricing tests for identifier-only cart input, ignored browser prices, variant pricing, unavailable/unpublished/out-of-stock items, invalid options, duplicates, quantity bounds, invalid prices, and integer overflow.
- CI run `48556774909`: source syntax checks PASS; relative-import validation PASS across 24 server files; **29 tests passed, 0 failed**.
- Latest test-verified code commit: `4f33d0d5d5bc76a1e6cd1da7b5908d8f72533c68`. Subsequent documentation/ledger-only commits are not expected to alter runtime code; CI is rerun on each push.
- The pricing core is not yet wired to an order-creation route. Shipping costs, tax calculation, validated shipping-address collection, and NGN FX quote policy are not yet configured. Do not create an order or initialize a provider until all four are authoritatively available.


### 2026-12-10 — Customer input validation and deployment limit

- Added `lib/payments/customer-input.js` for server-side validation/normalization of email, customer name, phone, and delivery address fields. Four new tests cover normalization and invalid/missing values.
- GitHub Actions run `48557134483`: **33 tests passed, 0 failed**; server syntax, browser syntax, and relative-import validation all passed.
- Checkout still cannot create orders: shipping eligibility/rates, tax treatment, and NGN FX policy are not configured. The new customer parser is a foundation only.
- Vercel Preview deployment lookup still points to READY deployment `dpl_2A6V9hFXhgsNQJSVrQBgw68B5WLU` at commit `dfc9ad865fcec186b05f53f18c5abf288aa5e278`, which predates the later pricing/customer-input modules.
- A direct Preview deployment request for branch head `8e1c96a9b3c8d6bcb9340821cbb703d08b3711d7` was blocked by Vercel API quota: more than 100 deployment API requests in the daily window; retry after 24 hours. No Production deployment was attempted or changed.



### 2026-12-10 — Checkout orchestration and atomic persistence foundation

- Added `lib/payments/checkout-service.js`: fail-closed checkout orchestration, customer/address validation, provider/currency eligibility checks, catalogue-only pricing, mandatory shipping/tax quotes, explicit FX quote validation, and decimal/BigInt half-up currency conversion.
- Added `lib/payments/checkout-repository.js`: server catalogue lookup, idempotency lookup, and a single PostgreSQL data-modifying CTE to create the pending order, immutable order-item snapshots, and payment attempt together. Line snapshot keys are explicitly mapped to the database recordset schema.
- Added `tests/checkout-service.test.js` and `tests/checkout-repository.test.js`; coverage includes browser-price tampering, disabled provider/currency, missing policy gates, NGN FX snapshots, rounding, idempotent replay, and atomic persistence contract.
- Initial validation found one test issue: zero FX rate was accepted and then its corrected error wording did not match the test assertion. The implementation now rejects zero rates and the error wording matches the test contract. GitHub Actions run `48636051465` on commit `152d00b9019b0f0729a596535fec0421eab77788` completed successfully: syntax checks PASS, relative-import validation PASS, **43 tests passed, 0 failed**.
- This code is not yet wired to a public checkout endpoint. Server-authoritative shipping eligibility, tax policy, and a production-grade FX quote source are still required. Provider initialization and webhooks are not connected; no checkout URLs or paid orders can be generated.
- Flutterwave sandbox secret key and webhook secret hash will be requested at the next provider-integration stage. Credentials must be configured in Vercel Preview environment variables, never committed or pasted into chat.
- All work remains on `feat/flutterwave-checkout-foundation`; base branch `development/storefront-build` and Production remain unchanged.


## Monolithic checkout policy enforcement — 10 Dec 2026

- Added `lib/payments/checkout-policies.js` as the server-side policy adapter used by checkout. Shipping is free only for configured destination country codes and products with a non-null `shipping_verified_at` timestamp. The catalogue repository now loads this verification field and order-pricing snapshots it into each line.
- Tax requires an explicit `NEXSORA_TAX_RULES_JSON` country rule containing integer basis points, shipping-tax treatment, and a policy version. Missing country rules fail closed; the implementation does not assume a zero tax rate.
- NGN conversion requires an HTTPS FX endpoint configured by `NEXSORA_FX_API_URL`, a source identifier, a policy version, a positive decimal rate, exact USD/NGN pair, and a fresh timestamp. Optional bearer credentials are read only from `NEXSORA_FX_API_KEY`. Default quote freshness is 15 minutes; configurable range is 30 seconds to 24 hours. No exchange rate is hardcoded.
- Added `POST /api/checkout` to the existing `api/index.js` monolithic dispatcher. It uses the existing checkout service, Neon repository, policy adapter and provider adapters; it does not create a separate function or service.
- The endpoint requires same-origin HTTPS writes, `NEXSORA_ORDER_CREATION_READY=true`, provider readiness, and a configured HTTPS `NEXSORA_CHECKOUT_CALLBACK_URL`. It persists pending orders atomically, initializes hosted payment, then stores the checkout URL. Idempotent retries return the existing hosted URL or retry initialization against the existing payment reference.
- Added repository support for updating a pending payment attempt with its hosted checkout URL.
- Added `tests/checkout-policies.test.js` for shipping allowlisting, product shipping verification, explicit tax rules, basis-point rounding, FX source/pair/freshness, and HTTPS enforcement.
- Neon Preview inspection confirms the existing published Shipping policy is conditional on supplier/carrier destination eligibility; product rows expose `shipping_verified_at`. The store has no structured tax rules yet. Preview Production branch was not queried or modified.
- **Configuration still required before enabling order creation:** approved shipping-country allowlist and policy version; approved country tax schedule and tax treatment; contracted/approved FX provider endpoint, API key if required, source name and policy version; HTTPS callback URL; sandbox provider credentials and webhook secret hash. These are merchant/policy inputs, not safe defaults to invent.
- Checkout remains disabled unless both order-creation and provider release gates are explicitly enabled. No production database or production deployment was modified.


## Payment event reconciliation and Preview validation — 10 Dec 2026

- Added `lib/payments/payment-reconciliation.js`: a single verification path for payment redirects and provider webhooks. It looks up the persisted attempt, checks provider identity and reconcilable state, re-queries the provider, and requires exact reference, amount, currency and successful status before changing order state.
- Added `lib/handlers/payment-events.js` and monolith routes `GET /api/payment-return`, `POST /api/webhooks/paystack`, and `POST /api/webhooks/flutterwave`.
- Paystack webhook requests are validated against the raw request bytes and the configured signature. Flutterwave requests are validated using the configured `verif-hash`. Redirect callbacks are treated as untrusted and trigger server-side provider verification.
- Added a bounded 5 MiB raw JSON reader to the monolithic dispatcher and disabled the platform JSON parser so webhook signature verification can use original request bytes. Existing JSON handlers continue receiving parsed `req.body`.
- The repository now supports provider-reference lookup and an atomic payment-attempt / order paid-state transition. Duplicate successful events return idempotently without a second paid-state write.
- Added `tests/payment-reconciliation.test.js` for exact persisted amount/currency verification, failed-verification no-write behavior, duplicate event idempotency and provider mismatch.
- GitHub Actions run `48639324634` completed successfully on commit `2e7c8680ad418a72e4f86428352883527464ad0a`: monolith syntax PASS, browser syntax PASS, relative imports PASS, **52 tests passed / 0 failed**.
- Vercel Preview deployment `dpl_9HeGdpD1NSxwpC6j43po9BbTRbn8` for commit `2e7c8680ad418a72e4f86428352883527464ad0a` reached READY. Runtime smoke checks confirmed `/api/payment-return` rejects missing references, both webhook paths accept POST only, and checkout status remains disabled.
- No sandbox payment was initiated and no live or Production payment configuration was enabled. Production database and production deployment remain untouched.
- Remaining activation inputs: verify each supplier and product's shipping countries; populate approved tax rules; configure a trusted FX quote endpoint for NGN; configure HTTPS callback URL; provide Paystack/Flutterwave sandbox secrets and Flutterwave webhook hash; then run real provider sandbox webhook/redirect E2E tests. Checkout must remain disabled until these pass.


## Checkout abuse controls and deployment quota note — 10 Dec 2026

- Added additive migration `database/migrations/0012_checkout_attempt_limits.sql` and applied it to Neon Preview branch `br-wandering-heart-aw72hnsu` only.
- `POST /api/checkout` now applies atomic database-backed fixed-window limits before pricing/provider work: 10 attempts per hashed source IP and 5 per hashed normalized email per hour. Raw IP and email are not stored in the limiter table.
- Latest source commit before this ledger entry: `79efd1231d8fd688c0dda5595b651839c2953323`.
- GitHub Actions run `48639958433` completed successfully: **52 tests passed, 0 failed**, including monolith syntax and relative-import checks.
- Vercel refused the latest source deployment with status target `upgradeToPro=build-rate-limit`. No deployment was forced again because the quota refusal is explicit and repeated retries would not fix it.
- Latest READY Preview before that rate-limit refusal is `dpl_ersBswGCPkZHSXYugFQcJnEU2HtN`, commit `0a1ee7bead436367c4f6d0d0ea9c9dcfe50d4d86`. It includes payment callback/webhook reconciliation but predates the checkout rate-limit patch.
- Checkout remains disabled. Current Preview database has 2 published products and 0 supplier-verified / 0 shipping-verified products. Shipping policy, tax rules, FX source, provider sandbox credentials and callback configuration remain unconfigured.


### Vercel redeployment retry — 10 Dec 2026
- A manual Preview deployment retry for latest ledger commit `32b980ef5e220fe1ef3e0522c4b22e52397ad93d` was attempted once after source work and CI completed.
- Vercel rejected the API deployment request with HTTP 402, resource `api-deployments-free-per-day`, stating the daily free deployment allowance was exceeded and to retry in 24 hours (`retryAfter=86400`).
- The initial retry request used an unsupported `target=preview` value and was corrected by omitting target (Vercel defaults omitted target to Preview); the corrected request then returned the quota error above.
- No CLI fallback was available because this execution environment has no checked-out local repository path or verified Vercel CLI session. No billing or plan setting was changed.
- Do not retry until the 24-hour quota window resets or the owner changes the Vercel plan. The last successful Preview remains `dpl_ersBswGCPkZHSXYugFQcJnEU2HtN`; the rate-limited source commits are newer and not yet deployed.


## Owner policy correction — worldwide free delivery / zero checkout tax — 10 Dec 2026

- Owner instruction: NEXSORA will select suppliers that deliver to all countries; delivery is free to customers worldwide. Remove supplier evidence from checkout.
- Checkout policy now returns eligible shipping for every destination with amountMinor 0; it no longer checks a country allowlist or shippingVerifiedAt.
- Checkout tax policy returns amountMinor 0 for every destination and no longer requires NEXSORA_TAX_RULES_JSON.
- Removed shipping_verified_at from the checkout catalogue SELECT and removed the field from authoritative order line snapshots. Existing schema columns remain for compatibility but are not used as checkout gates.
- Added policy tests for multiple countries, missing supplier evidence, absent allowlists, and zero tax without tax configuration.
- No shipping charge, checkout tax, FX fee, or FX markup is added. NGN transactions still require a currency conversion calculation from the USD catalogue price; this is not a fee/markup and no rate is hardcoded.
- Checkout remains disabled until provider sandbox credentials, callback configuration, and provider E2E tests are complete. No Production database or deployment was changed.


## NGN conversion blocker reduced — 10 Dec 2026

- Implemented a keyless daily USD/NGN rate quote using ExchangeRate-API Open Access; strict response/base/rate/timestamp checks reject stale (>36h), future, failed, and unsupported-pair quotes.
- The source rate is only used internally for NGN checkout calculation. No FX fee or markup is added; half-up rounding and the quote snapshot are retained for payment reconciliation.
- Added tests for successful source parsing, attribution metadata, unsupported pairs, provider failure, and stale-rate rejection alongside the worldwide free-delivery/zero-tax policy.
- Provider terms require attribution and prohibit redistribution of raw rates. Checkout must display “Rates By Exchange Rate API” with link to https://www.exchangerate-api.com/docs/free before NGN checkout is released.
- Sandbox payment credentials and provider end-to-end tests remain outstanding. Production remains untouched.


## Redeploy retry, CI repair, and checkout conversion implementation — 10 Dec 2026

- Repeated Vercel deployment on the worldwide-free-delivery commit succeeded: deployment `dpl_CAe7oWwacowBKSQLzU8ej2qhYbju`, Preview URL `https://nexsora-storefront-kvilf4han-nexora-apparel.vercel.app`, READY. This redeploy is based on commit `24b6c0ff764edc67be0fd09bf01fa08ec4c01b2d`.
- Found and corrected the earlier CI failure: stale `tests/checkout-policies.test.js` expectations still asserted supplier verification, allowlisted shipping and configured tax rules. Current policy tests now assert worldwide free delivery, no supplier evidence, and zero checkout tax. Run `48652185330` (run number 281) passed, 52 tests, 0 failures, syntax/import checks passed.
- Implemented NGN conversion policy with ExchangeRate-API Open Access daily USD base rate. Validates provider success, USD base, positive NGN rate, non-future update timestamp and maximum 36-hour age. No FX fee/markup; half-up conversion and rate snapshot retained. Added tests for success, source metadata, unsupported pair, failed provider, and stale rate.
- Added required ExchangeRate-API attribution link in checkout payment dialog and updated NGN copy to state no extra FX fee/markup.
- New FX/presentation source commits: `5ec8290fc6544a1ac80102b304f65003c7c4b161`, `24137780dad748a90be0908da7cdda0a8a6412ce`, `2af8c7089f4f66638b3df2bb521183644d9d37e2`, `284a91a21ae40fa5dcf1bb51c3918423e56fa42b`, `b04d125f0525ef9d0ad363ae7b1524ff4da4c8ab`, `141c01ad26507b814e11fd5af83708987550c48c`, `70fda256a5b6dbb9a8d9171e63d0849a123da042`.
- Run `48652346972` (run number 285) passed on commit `284a91a21ae40fa5dcf1bb51c3918423e56fa42b`: 52 tests, 0 failures; monolith syntax, browser syntax, and relative imports passed. The checkout UI attribution and NGN wording commits came after that run and require a fresh CI run.
- Latest Preview deployment attempt for the newer FX/UI commits was rejected by Vercel with HTTP 402 `api-deployments-free-per-day`, retry after 86400 seconds. No production deployment or database was touched. Last successful Preview remains `https://nexsora-storefront-lee60x4s4-nexora-apparel.vercel.app` on commit `81c99f30b5b0cccc3e855cb490280ce551c5d579`; it does not include the newer FX policy/UI commits.
- Remaining release requirements: latest commit CI; Preview deployment after Vercel quota reset; sandbox provider credentials and end-to-end Paystack/Flutterwave verification. Checkout stays disabled; no live payment credentials were added.


## Preview bootstrap, redeployment and provider-verification hardening — 11 Dec 2026

- Added `NEXSORA_ADMIN_SETUP_TOKEN` as a Vercel **sensitive Preview-only** environment variable scoped to `feat/flutterwave-checkout-foundation` (environment variable ID `ralPVavc240WwOgV`). The secret value is intentionally not stored in GitHub or the ledger. No Production variable was changed.
- Re-deployed commit `70fda256a5b6dbb9a8d9171e63d0849a123da042` after setting the Preview bootstrap token. Deployment `dpl_75ccuDNs5neDTLg7S8seoq1yadMy` reached READY at `https://nexsora-storefront-5dpiwf31p-nexora-apparel.vercel.app`.
- The prior admin login blocker was missing first-owner initialization, not a broken sign-in handler. `/admin` now has the required Preview setup token available; the owner still needs to submit the one-time setup form with their chosen email and password. The setup handler creates the first owner, audit row and session atomically, then sets the HTTP-only session cookie.
- Added strict Flutterwave decimal amount parsing: over-precision amounts can no longer round into a false exact match. Added 15-second provider request timeout and tests for the timeout signal and exact minor-unit conversion.
- Draft PR #2 opened: https://github.com/Nexora-Apparel/nexsora-storefront/pull/2. It is intentionally not merged; base branch and Production remain unchanged.
- GitHub Actions run `48676666226` (run #293, pull_request) completed successfully on head `0a013ea887297be81fca260e922ad5e4755a6b44`: **54 tests passed, 0 failed**; monolith syntax, browser syntax and relative imports passed.
- Vercel Preview payment credentials are still absent. Inspection found only Production-targeted Paystack key entries; no Preview Paystack/Flutterwave secret, webhook secret hash, or checkout callback URL is configured. Do not copy Production keys into Preview and do not enable release gates.
- Checkout remains disabled pending sandbox credentials, provider dashboard callback/webhook setup, and real Paystack/Flutterwave sandbox end-to-end tests. Production database, Production environment variables, and Production deployment were not modified.


## Latest validation and Preview deployment — 11 Dec 2026

- Draft PR #2 head is `54ccbfaa3df1c2ac662b191f431ac423fa0c9396`; PR remains open and unmerged.
- Push validation run `48676780943` (run #295) and pull-request validation run `48676783236` (run #296) both completed successfully on the same head: **54 tests passed, 0 failed**. Server syntax, browser syntax, and relative import validation all passed.
- Vercel automatically deployed the current branch head after the ledger update: deployment `dpl_7WztEioPXUYL7UjTrPvLEDn2Uj6b`, READY, URL `https://nexsora-storefront-qyzw34zxl-nexora-apparel.vercel.app`, commit `54ccbfaa3df1c2ac662b191f431ac423fa0c9396`.
- The sensitive first-owner setup token remains Preview-only and scoped to this feature branch. The owner must complete `/admin` first-time setup using the one-time token and their chosen email/password; the application then creates the owner and session. No admin account was created by automation.
- Preview has no Paystack or Flutterwave sandbox secrets/webhook hash or checkout callback configured. Production-only Paystack entries were left untouched. Checkout release flags remain unset/closed.


## Admin/store-manager scope correction — 11 Dec 2026

- Owner confirmed the existing NEXSORA store manager login already works. The earlier first-owner bootstrap assumption was incorrect and is not a valid project blocker.
- Preserve the existing admin/store-manager interface, credentials, sessions, and authentication flow. Do not create a second manager, replacement admin account, or duplicate dashboard.
- Checkout integration must feed the existing order-management workflow; it must not introduce a separate management surface.
- Removed first-owner bootstrap from the payment architecture release blockers and immediate next stages. No admin account or existing authentication data was changed.
- A Preview-only `NEXSORA_ADMIN_SETUP_TOKEN` was previously added in Vercel (variable ID `ralPVavc240WwOgV`). It is unnecessary for the confirmed working login. The available Vercel connector exposes listing/editing but no delete operation, so removal from Preview settings remains a dashboard cleanup item; Production was not touched.


## Existing Store Manager — payment record visibility — 11 Dec 2026

- Extended the existing authenticated `GET /api/admin/orders` response with the latest payment attempt for each payment-verified order: provider, charged currency, integer minor-unit amount, attempt status, provider reference, transaction ID and verification timestamp.
- Updated the existing `admin/admin.js` order card to retain the USD catalogue order value while separately displaying the actual provider charge and payment record. Provider references and transaction IDs are HTML-escaped before rendering.
- No new Store Manager, dashboard, login, authentication route, role, or admin account was introduced. No fulfilment transitions or customer email behaviour changed.
- Source commits: API `1eb879711d9eaa9c3a9ba048f3baf918f8ce59ad`; existing manager UI `931a2d74f2a2a4b83b0c3563bd885fbd15b7ad71`.
- This is an admin visibility improvement only. It does not enable checkout, create payments, alter provider release gates, or modify Production. CI validation is required before this stage is marked passed.


## Stage: Checkout and Store Manager visual refinement — 11 Dec 2026

- Refined the existing cart and payment-method dialog presentation in `src/styles/catalogue.css`: improved spacing, hierarchy, controls, provider selection states, status messaging, and small-screen layout.
- Refined the existing Store Manager in `admin/admin.css`: improved workspace spacing, navigation, metric cards, forms, tables, review/order cards, payment-record visibility, focus states and responsive layouts.
- Preserved existing page structure, branding, route paths, authentication, monolithic API architecture and payment release gates.
- CSS-only changes; no payment activation, order creation, provider configuration, Production changes, or new manager/login.
- Commits: `1a6b910161b896ad06f8ee05f6fccf9e0d291c5f` (cart/payment presentation), `162ac2b901208007dd6ee92161aa97d634dea387` (Store Manager presentation).
- These changes are on `feat/flutterwave-checkout-foundation`; they are not deployed. The feature branch remains diverged from `development/storefront-build` and must be synchronized/reviewed before integration.
- Deployment retry remains deferred; no Vercel deployment was initiated by this stage.


## Checkout delivery form and gated order submission — 11 Dec 2026

- Added customer delivery fields to the existing Cart payment dialog: full name, email, phone, country name and ISO alpha-2 code, street address, optional address line 2, city, region and postal code.
- Added responsive form styling in `src/styles/catalogue.css`; retained the current NEXSORA visual system and existing cart/dialog structure.
- Connected the form to the existing monolithic `POST /api/checkout` endpoint using the existing cart identifiers and quantities. The server remains authoritative for product availability, prices, free worldwide delivery, zero checkout tax, FX conversion, order persistence and payment initialization.
- Added explicit `orderCreationReady`, `checkoutReady` and `canSubmitOrder` fields to the existing checkout-status response. The browser refuses submission unless both release gates and provider availability are true. The backend independently enforces its own release gates.
- Failed requests leave the cart unchanged and display a customer-safe status message. A successful response is only redirected when the server returns an HTTPS hosted checkout URL.
- Source commits: `9afc2efcd8482bc7c3e44bbbf403bc8d151612e4` (status readiness), `cc036d45c256896967dc7677f96aa626ba3b489d` (delivery form), `1614bc4571b442a4e219401e5e66340b1aec8e28` (checkout request), `d03be7925ed78b4a51f51eedc552a364129b72fe` (country-based provider recommendation and release-gate control), `29d6ec21dfeac9036f04182b2bf6c4520cfedd08` (responsive form styling).
- GitHub Actions run `48711875703` (run #332) completed successfully on checkout implementation commit `29d6ec21dfeac9036f04182b2bf6c4520cfedd08`: monolith API/handler syntax, browser module syntax, relative CommonJS imports, and the repository test command all passed. The workflow summary does not expose a test count for this run.
- Checkout release flags remain closed pending approved sandbox credentials and provider end-to-end verification. No payment was enabled; no Production resources or deployment were changed.
- PR #2 remains draft/unmerged. Feature branch synchronization is still blocked by divergence from `development/storefront-build` (108 commits ahead, 18 behind at this checkpoint). No blind merge or rebase was performed.
- Vercel deployment retry remains deferred as instructed.


## Store Manager order lifecycle and delivery-contact visibility — 11 Dec 2026

- Fixed a data-contract mismatch: the checkout validator now preserves the delivery country name alongside the ISO alpha-2 code, and the browser sends both values into the server-side customer snapshot.
- Added additive migration `database/migrations/0013_customer_delivery_contact.sql` for `orders.customer_phone`; checkout persistence stores the validated phone number, and the existing authenticated order endpoint exposes it to the existing Store Manager.
- Corrected Store Manager address rendering to use the actual checkout snapshot keys (`line1`, `line2`, `city`, `region`, `postalCode`, `countryName` / `countryCode`) rather than legacy field names.
- Improved order cards with customer phone, order/payment/shipment/delivery timeline, and accurate payment confirmation draft wording that distinguishes USD catalogue value from the actual charged amount/currency.
- Added country-name validation coverage. Existing payment-verified-only order listing and legal fulfilment transitions remain unchanged.
- Commits: `1006318173c58000357cc2c72504610d1d0aea9c` (customer input), `3e2d283a0d5e997a929d697011ade15b09260882` (order persistence), `cbd51f2181c1e14eed218b22062a9194f17ea5f6` (admin order API), `1b9aa8b02b65d3bcc476ca8412e4f6bbdb150cf5` (admin UI), `82feef189196fb7f9ce1513ad05c3cffb766cf7d` (validation test), `42fb9502dfe1fdb9111e0d69f3c579d0abc95065` (additive migration), `01e459f2c1af5b2dc56c3b7579e91f1c68db3ca4` (checkout country snapshot), plus the current order-card refinement.
- Migration is authored but has not been applied to Preview or Production. Do not deploy or activate order creation until the migration is applied to the intended Preview database and validated.
- Existing branch divergence and PR #2 draft state remain unresolved. No Production mutation or deployment was performed.


- Validation follow-up: run `48712248751` (run #344) passed API syntax, browser syntax and import checks but exposed four checkout-service test fixtures that lacked the newly required country-name field (50 passed, 4 failed). Updated the shared service fixture and added assertions that phone and country name are retained in the persisted order snapshot; rerun required before marking this stage green.

- Validation rerun passed: GitHub Actions run `48712291522` (run #346), 54 tests passed, 0 failed; API/handler syntax, browser syntax and relative CommonJS imports also passed on the corrected checkout fixture commit. Migration `0013_customer_delivery_contact.sql` remains unapplied pending Preview database review.


## Existing Store Manager — order history and operational reporting — 11 Dec 2026

- Extended the existing authenticated `GET /api/admin/orders` endpoint with validated date-range filters, bounded server-side pagination (25 per page, maximum page size 100), and search across order number, customer name and email.
- Added report aggregates for payment-verified orders: total order count, catalogue order value in USD cents, and separate counts for the existing fulfilment states (`paid`, `processing`, `shipped`, `delivered`). Payment verification remains a separate condition from fulfilment state.
- Added a filtered order count for pagination so selecting one fulfilment stage does not inflate the page count using other stages. Summary totals remain grouped across all fulfilment stages for the selected search/date range.
- Extended the current Orders & fulfilment view with date filters, report metrics, and Previous/Next pagination. Existing order cards, manual fulfilment controls, authentication, routes, and page structure are retained; styling follows the current Store Manager visual system.
- Added pure query validation and unit tests for pagination bounds, valid inclusive date ranges, invalid dates, reversed ranges, and unsafe pagination values.
- Source commits: `aad25b94d080960277b24c6635d645f9d4384392` (query parser), `fe2ff287cf6582ea9e900cd63317a054a09a325c` (tests), `9072a77867a5e6c02b2e9ba3410be8b0c3d60a9d` (report API), `3976c7555b6fcbbef52ad67d03fa27e561ef6cb3` (status-filtered pagination count), `83c4440dc3123ef107742219edccd4eeb09fe5d4` (existing manager markup), `d9962259ce31ca359885361a2997cad3d765102f` and `34464989496022e60d7abe9ccec6b8fd8ec50ae0` (existing manager behaviour), `d6f9a185411df534bee0e3b50e04bf1ed33e80a4` and `3afab1fab6826801da4737b15d82fca4e90e18ca` (responsive styling and metric layout).
- GitHub Actions run `48712862060` (run #357) completed successfully on head `3afab1fab6826801da4737b15d82fca4e90e18ca`: **58 tests passed, 0 failed**; monolith API/handler syntax, browser syntax, and relative CommonJS import validation passed.
- No deployment or database migration was applied. Checkout/payment release gates remain closed; Production resources remain untouched. PR #2 remains draft and unmerged; branch synchronization is still outstanding.


## Existing Store Manager — supplier fulfilment exception queue — 11 Dec 2026

- Extended the existing authenticated order-history endpoint with a validated `attentionOnly=true` filter. The filter is restricted to payment-verified orders and does not create or infer new order states.
- Operational exceptions are evidence-based and derived from existing fields in migration `0007_manual_fulfilment_metadata.sql`:
  - `paid` or `processing` with no supplier order reference;
  - `shipped` with a missing carrier or tracking number;
  - `delivered` with no recorded `delivered_at` timestamp.
- The report API now returns exception counts alongside the existing status aggregates. Counts follow the selected search/date range; the exception-only toggle filters the displayed order list and its pagination count.
- Existing order cards identify the missing fulfilment information and preserve editable supplier reference, carrier, tracking number/URL and internal notes. The existing order status transition rules and audit logging remain in place.
- Added strict boolean validation for the new filter and a regression test. An intermediate test run failed because the prior defaults assertion did not include the newly added `attentionOnly: false` property; the assertion was corrected and the complete rerun passed.
- Commits: `68c606663fd58c172f822d11958574ddcc29f956` (query validation), `c583bebcbc5273658a34fcf9e6def63355d141bc` (filter tests), `51eb9551236cc25f79381c5a13e961f93ae8d161` (exception summary/filter API), `6973a8998642905230aab7e82c3c82d6a27dad50` (existing manager filter and summary markup), `bda2b9bb69d6441482edb3d8b40b194697093f87` (order-card exception indicators and filter wiring), `f6569c7c1c30f0a2cd1ea235add6087996e3a370` (remove unused predicate), `e054006a3d9cb99de13494978b703e05a76ebea4` (responsive exception styling), `318c3044dfd4871d19488fc97f783a49e1de415f` (test assertion correction).
- GitHub Actions run `48713835669` (run #366) completed successfully on head `318c3044dfd4871d19488fc97f783a49e1de415f`: **59 tests passed, 0 failed**; monolith API/handler syntax, browser syntax and relative CommonJS import validation passed.
- No deployment, database migration or Production mutation was performed. Existing Preview database migration review and PR #2 branch synchronization remain outstanding. Payment release gates remain closed.


## Existing Store Manager — optional supplier references and fulfilment performance — 11 Dec 2026

- Corrected the exception queue: a missing supplier order reference is no longer an operational exception and does not appear in the attention-only filter or exception totals.
- Kept the supplier order reference field available as optional internal metadata. It can be entered after a manual supplier order only when the supplier provides a reference; it is not required to process, ship, or complete an order.
- Added evidence-based overall fulfilment metrics to the existing Orders & fulfilment report: shipments with both carrier and tracking number, count of delivered orders with valid shipped/delivered timestamps, and average recorded transit duration calculated only from valid timestamp pairs.
- The report is store-wide, not supplier-ranked: the current records do not establish verified supplier identities, so no supplier-specific performance score, SLA, or delivery estimate is fabricated.
- Attention exceptions are limited to incomplete shipment tracking on shipped orders and missing delivery timestamps on delivered orders. Payment verification remains independent of fulfilment status.
- Updated the existing Store Manager labels and explanatory copy. No new manager, login, route, service, supplier registry, schema migration, customer-facing tracking page, email automation, deployment, or Production change was introduced.
- GitHub Actions run `48715507076` (run #368) passed on implementation commit `cef0431e92494146cfb2d574e8fe84240c509499`: **60 tests passed, 0 failed**; monolith API/handler syntax, browser module syntax and relative CommonJS import checks passed.


## Customer-facing order tracking — initial implementation — 11 Dec 2026

- Added the customer tracking page at `/track-order/` in the existing storefront and added footer links across the homepage, Shop, Product, Cart, FAQ and Policies pages.
- Customers look up a paid order using the order number and checkout email. After a successful hosted-payment return, the payment-return handler redirects the browser to the tracking page with the order number prefilled.
- Added public `POST /api/order-tracking` in the existing monolithic API dispatcher. It enforces same-origin requests, validates inputs, rate-limits by IP and order/email pair using the existing authentication-attempt limit table, and returns only payment-verified orders.
- Customer response is allow-listed: order number, status, order timestamps, carrier, tracking number, HTTPS tracking URL, shipped/delivered timestamps, and item names/quantities. It excludes customer contact/address, payment details, supplier reference and internal fulfilment notes.
- Customer UI renders order progress, shipment details, carrier link and items. It does not invent dispatch or preparation timestamps when those events are not stored.
- Added unit tests for lookup normalization, invalid inputs, public-field privacy, HTTPS-only carrier links and allowed order states.
- Transactional tracking emails are not yet configured. The customer can use the tracking page directly; automated dispatch emails and secure email delivery of tracking links require a transactional email provider and verified sender configuration.
- No new application, Store Manager, login, database migration, deployment, or Production change was introduced.
- GitHub Actions run `48717914034` completed successfully on implementation commit `4aff3402f7d001b4185c019851ef9e1b2f378ce6`: **65 tests passed, 0 failed**; monolith API/handler syntax, browser module syntax and relative CommonJS import checks passed.
- Manual integration blocker: transactional email provider and verified sender credentials are not configured in this repository. The tracking page and secure lookup work independently; automated dispatch notifications and email-delivered tracking links remain disabled until a provider is selected and configured.


## Stage: Resend transactional order email foundation — 11 Dec 2026

- Connected Resend account was inspected; no sending domains were initially registered.
- Registered `notifications.shopnexsora.store` in Resend (domain ID `72afda27-9c50-4595-a5d1-29b9965d6723`, US East, sending enabled, receiving disabled, open/click tracking disabled).
- Resend supplied four DNS records (DKIM TXT, SPF MX, SPF TXT, and return-path CNAME). They have **not** been added to Cloudflare because explicit owner approval is pending. Domain status remains `not_started`; verification has not been initiated.
- Added `lib/email/order-notifications.js`: Resend API adapter, branded order confirmation/shipment/delivery content, HTML escaping, 10-second request timeout, customer checkout email recipient, and `hello@shopnexora.store` Reply-To.
- Added fail-closed `NEXSORA_EMAIL_ENABLED` gate. Sending is disabled by default and the outbox is not touched while disabled. API key is read only from `RESEND_API_KEY`; no key is committed.
- Added event triggers: order confirmation after successful payment reconciliation; shipment notification after the order is marked shipped and carrier/tracking details exist (including a later tracking-details update); delivery notification after the existing Store Manager records delivered status.
- Added additive migration `database/migrations/0014_order_email_notifications.sql` for idempotent outbox records, event uniqueness, attempt count, retry scheduling, provider message ID and delivery state. Migration is authored but unapplied; no Preview or Production database was changed.
- Added `tests/order-email-notifications.test.js` for event templates, unsupported events, HTML escaping, default-disabled behavior and Resend API request construction.
- Added the new feature branch `feat/resend-transactional-email` from tracking-complete commit `6c8f90380a25165efc773255233b30eb5c79bf9d`.
- Draft PR #3: https://github.com/Nexora-Apparel/nexsora-storefront/pull/3. It is stacked on `feat/flutterwave-checkout-foundation` to avoid carrying the unrelated divergence against `development/storefront-build`. It remains draft, unmerged and not deployed.
- Latest feature branch commit at ledger update: `ae40bed6258b7dc1e032f73c00a850210fc0d55b`.
- CI run lookup for the latest commit returned no workflow run; syntax and test validation are therefore **not yet claimed**. The validation workflow was updated to include the new branch.
- No email has been sent. No API key or Vercel environment variable has been created. No DNS record, deployment, payment gate, database, or Production resource has been changed.

### Remaining email release gates
1. Owner approval to add the four exact Resend DNS records to Cloudflare as DNS-only records; merge SPF mechanisms if a record already exists at the same name, and do not replace any existing MX record without separate review.
2. Verify the Resend sending domain after DNS changes.
3. Apply migration 0014 to the intended Preview database only after schema review; do not apply it to Production implicitly.
4. Create a restricted Resend API key and store it as a Vercel Preview environment secret; configure `NEXSORA_EMAIL_ENABLED=false` until a safe approved test and full event verification are complete.
5. Validate CI, then test order confirmation, shipment and delivery events, duplicate suppression, retry behavior and customer privacy.
6. Keep Production email sending disabled until Preview verification and the separate deployment/production approval gates are satisfied.


## DNS correction — 11 Dec 2026

- Correct storefront domain spelling is `shopnexsora.store`. The initially registered Resend domain `notifications.shopnexora.store` was a spelling error; it remains registered but unused because Resend requires explicit confirmation before irreversible domain removal.
- Removed four mistakenly created DNS records under the misspelled hostname. No pre-existing records were touched.
- Created the correct Resend domain `notifications.shopnexsora.store` and added its four DNS records to Cloudflare as DNS-only: DKIM TXT, feedback MX priority 10, SPF TXT, and return-path CNAME. Verified all four returned exact intended hostnames and `proxied:false`.
- Existing root Cloudflare Email Routing MX records and root SPF were not changed.
- Started Resend verification. Latest check: domain status `pending`; DKIM, MX and SPF TXT are pending; return-path CNAME not_started. No email sent.

## Stage: Resend transactional email — verification and retry hardening

Updated: 2026-12-11

- Resend sending domain `notifications.shopnexsora.store` is now verified. DKIM, sending MX, SPF TXT and return-path CNAME all report verified.
- Created a dedicated Resend sending-only API key restricted to the verified domain. Secret is stored only in Vercel; no credential value is recorded in this ledger or Git.
- Vercel project `nexsora-storefront` now has `RESEND_API_KEY` as a sensitive Preview-only variable.
- Preview-only `CRON_SECRET` was added for the protected email retry worker.
- Preview-only `NEXSORA_EMAIL_ENABLED=false` is explicitly set. No customer email can be sent until a separately reviewed activation step changes this gate.
- Hardened `lib/email/order-notifications.js`:
  - Resend `Idempotency-Key` is stable per order/event, reducing duplicate delivery risk on uncertain network outcomes.
  - Customer email validation now uses a whitespace-safe address expression.
  - Failed sends use capped retries with 5, 10, 15 and 20 minute backoff; maximum five attempts.
  - Stale in-flight claims can be reclaimed only within Resend's 24-hour idempotency window (23-hour guard).
  - Added a bounded due-notification dispatcher with concurrency-safe claims.
- Added protected `GET /api/email-retries` handler inside the existing monolithic API dispatcher. It requires constant-time Bearer secret comparison and returns aggregate counts only.
- Added retry-worker route to `api/index.js`; API remains one Vercel function and no second service/function was introduced.
- Added tests for valid/invalid customer email addresses, fail-closed worker behavior and Resend idempotency header.
- GitHub Actions run `48737388904` (run #403) succeeded on commit `aa478b5abec7daa4b5e80412f553c5191d1be360`; monolith syntax, browser syntax, relative imports and the complete `tests/*.test.js` suite passed.
- Latest code commits:
  - `aa087c41f00614833531ee9e037587738b1e486e` — idempotent retry/backoff implementation.
  - `247d9f3783604ef77a5bdf97e4984e191e48332e` — protected retry worker handler.
  - `b3ff6e6b4c481a1b73800cfd92e9df9955e51bf3` — register worker through monolith.
  - `aa050849cdaabff9d6c2567e5ca3df772b671736` — test coverage for idempotency and disabled worker.
  - `aa478b5abec7daa4b5e80412f553c5191d1be360` — malformed-email fixture correction.
- PR #3 remains open, draft, unmerged. No Production environment values changed; no email sent; migration 0014 remains unapplied.
- Retry dispatcher code is ready, but recurring schedule activation remains a separate deployment/configuration task. Vercel Schedules can target Preview, but the current monolith must remain publicly routable; do not mark retries fully automatic until the HTTP schedule target is configured and tested.
- Deployment review found the only ERROR deployment in the recent project history was old commit `267a9528b46da22ac02399a15dfadb8542b612bf` on `development/storefront-build`. A newer READY Preview exists for that branch, so do not redeploy the stale failed commit. Deploy the latest reviewed email feature branch commit to Preview instead.

### Preview database and deployment verification — 2026-12-11

- Identified the Vercel-managed Neon Preview branch for `feat/resend-transactional-email`:
  - Neon project: `purple-band-73189338` (`nexsora-storefront-db`)
  - Preview branch: `br-raspy-breeze-awtaqco2` (`preview/feat/resend-transactional-email`)
  - Parent is Neon `main`; Production/main branch was not modified.
- Reviewed existing Preview schema before migration. The branch had the baseline `orders` table but lacked fulfilment/payment snapshots, customer phone, payment attempts, checkout attempt limits, homepage content, product variants/supplier stock and the email outbox.
- Applied the missing additive migrations in order to this Preview branch only: 0007 through 0014. Existing earlier migrations 0001–0006 were already reflected in the schema.
- Verified the resulting Preview schema:
  - `orders` now contains fulfilment metadata, payment currency/minor-unit snapshots, FX snapshot fields and `customer_phone`.
  - `payment_attempts`, `checkout_attempt_limits`, `homepage_content` and `order_email_notifications` exist.
  - `order_email_notifications` has the event uniqueness constraint, order FK, event/status checks and retry index.
- No migration was applied to Neon `main` or any Production database.
- Vercel Preview environment verification:
  - `RESEND_API_KEY`: present, sensitive, Preview only.
  - `CRON_SECRET`: present, sensitive, Preview only.
  - `NEXSORA_EMAIL_ENABLED`: explicitly `false`, Preview only.
- GitHub Actions run `48737465117` (run #405) succeeded on commit `df28780492d47ee0aa6dd060643b0e686816785f`; all syntax/import checks and the complete `tests/*.test.js` suite passed.
- Created a fresh Vercel Preview deployment from the latest email feature branch commit:
  - Deployment: `dpl_G9qxDqk2uAbqxrQa5FbwaJP8wCLp`
  - URL: `https://nexsora-storefront-p69c1s84l-nexora-apparel.vercel.app`
  - Commit: `df28780492d47ee0aa6dd060643b0e686816785f`
  - State: READY.
- The older Vercel ERROR deployment `dpl_53sgVLxsqZyh9E3AUyRcGjeRAB8x` was from stale commit `267a9528b46da22ac02399a15dfadb8542b612bf`. It was not redeployed because a newer development Preview already superseded it. Instead, the latest email feature commit was built successfully.
- No Production deployment or domain assignment was performed. No email was sent. End-to-end HTTP smoke testing remains unverified from this session.
- Retry dispatcher is implemented and protected, but a recurring Vercel Schedule has not yet been activated. Keep the email feature marked gated until schedule invocation is tested and email activation is separately approved.

### Retry schedule configuration — 2026-12-11

- Added Vercel Schedules entry `nexsora-order-email-retries` in `vercel.json`.
- Schedule: every 15 minutes, UTC, 15-minute jitter; this is the minimum cadence on Vercel Hobby.
- Target: existing monolithic API route `GET /api/email-retries`, protected by the Preview-only `CRON_SECRET` bearer check.
- The route remains inside `api/index.js`; no extra Vercel function, microservice, or admin surface was created.
- Corrected retry backoff to 5, 10, 15 and 20 minutes based on the already-incremented claimed attempt counter. The 15-minute scheduler cadence means due retries are picked up on the next schedule run.
- Vercel Schedules supports Preview environments; the schedule will register when the updated Preview deployment becomes ready.
- Keep `NEXSORA_EMAIL_ENABLED=false` until the scheduled worker invocation and all customer-email flows are verified. The schedule is safe to run while disabled: it exits before querying the outbox or contacting Resend.
- Latest implementation commit before this ledger entry: `6f575dacb2379a7c20e35f1c889846f521ccd93b`.

### Deployment quota blocker — 2026-12-11

- Latest implementation and schedule configuration are committed at `7c9e59d45a8065722416f4c920ad57c41ca41220`; GitHub Actions run `48737833090` (run #413) completed successfully.
- A fresh Preview deployment from that latest commit was attempted after the user explicitly authorized redeployment.
- Vercel rejected the deployment request with HTTP 402: `api-deployments-free-per-day`, retry window 86,400 seconds (24 hours). No project plan, billing, security or team settings were changed.
- Last verified READY Preview remains deployment `dpl_HCeJSDwQZPVbSamYvBURSYq346ba`, URL `https://nexsora-storefront-ieuw6hl7g-nexora-apparel.vercel.app`, commit `b55d45fc38159124c7c89b4de4e71c5ccb866faf`.
- That READY deployment includes the retry dispatcher and Preview database migrations but predates the final Vercel Schedules config and retry-backoff correction. Do not claim the recurring schedule is active until a deployment containing commit `7c9e59d45a8065722416f4c920ad57c41ca41220` reaches READY.
- Next deployment attempt is blocked until Vercel's 24-hour quota window resets or the account owner resolves the plan/resource limit. Production remains untouched; email sending remains disabled.


### Preview redeployment succeeded — 2026-12-11

- After the prior daily deployment quota rejection, a fresh Preview deployment was successfully created from the latest recorded feature-branch head:
  - Deployment ID: `dpl_3SD5wsQQXJ6V6ztHU1EdCsUjTyXs`
  - Preview URL: `https://nexsora-storefront-ezma3hpje-nexora-apparel.vercel.app`
  - Branch: `feat/resend-transactional-email`
  - Commit: `efc3091fac6e6acc913d48c701ca86a4864cad11`
  - Final state: `READY`
- Vercel build log confirms GitHub clone, dependency installation, successful build completion and deployment output. Only non-fatal Node engine and npm config warnings were reported.
- Live HTTP smoke checks against this exact deployment:
  - `GET /` returned HTTP 200 and the NEXSORA homepage HTML.
  - `GET /track-order/` returned HTTP 200 and the customer order-tracking page HTML, including its stylesheet and browser module.
  - `GET /api/email-retries` without a Bearer secret returned HTTP 401 `unauthorized`, confirming the retry endpoint is protected against unauthenticated invocation.
- These checks confirm the deployment and the named page/route responses; they do not constitute browser interaction testing, successful authenticated cron execution, or transactional email delivery testing.
- Preview-only `NEXSORA_EMAIL_ENABLED=false` remains in force. No test or customer email was sent.
- Production deployment, production aliases/domains, payment activation, database main branch, and billing/plan settings were not changed.
- Vercel deployment ID and URL above supersede the previous quota-blocked deployment status for the latest recorded commit.


### Store Manager duplicate-section correction and follow-up deployment blocker — 2026-12-11

- Live inspection of the READY Preview found the existing Store Manager page returned HTTP 200 but contained a duplicate `Store settings` block outside its intended section.
- Removed only the duplicate markup; the original Store Manager, authentication forms, routes, navigation and settings section were preserved.
- Fix commit: `69043db6508ad3849f71dd204cc0782d25310939` on `feat/resend-transactional-email`.
- A follow-up Preview deployment was attempted for this exact commit. Vercel rejected it with HTTP 402 `api-deployments-free-per-day`, retry window 86,400 seconds. No billing, plan, team security or deployment settings were changed.
- The previous READY deployment `dpl_3SD5wsQQXJ6V6ztHU1EdCsUjTyXs` remains live for commit `efc3091fac6e6acc913d48c701ca86a4864cad11`; it does not contain the Store Manager duplicate-section correction.
- Next: after Vercel's daily quota resets, deploy commit `69043db6508ad3849f71dd204cc0782d25310939` to Preview and verify the duplicate block is absent. Do not deploy Production.


### Production-domain stale deployment diagnosis — 2026-12-11

- User reported that the previously supplied Preview URL displayed an outdated store. Investigation confirmed the actual custom production domain `shopnexsora.store` is also serving the old coming-soon scaffold.
- Vercel project `nexsora-storefront` has verified project domains `shopnexsora.store` and `nexsora-storefront.vercel.app`.
- The latest Production deployment is READY but was built from `main` commit `8d93508c20dd87a1a643206d1c9c55ea727e22df`, commit message `chore: initialize NEXSORA storefront repository`. Direct HTTP fetch of `https://shopnexsora.store/` returned the old coming-soon landing page. `nexsora-storefront.vercel.app` returned the same HTML.
- GitHub comparison shows `development/storefront-build` is 354 commits ahead of `main` and 0 behind. Thus the Production deployment is not deploying the developed storefront branch.
- The latest previously READY Preview from `development/storefront-build` is commit `0a40829f5eb774dde1e35b6a9d0d323de5549394` at `https://nexsora-storefront-99aw32dpb-nexora-apparel.vercel.app`; it serves the developed NEXSORA homepage and Store Manager, but predates order tracking (its `/track-order/` path returns 404).
- The Resend feature branch is not a clean substitute for the current development branch: comparison shows it is 27 commits ahead of its checkout base, while the checkout feature branch is 162 ahead and 18 behind `development/storefront-build` with divergence. It contains newer checkout/tracking/email work but does not include all newer development-branch commits.
- Therefore do not promote the current Resend feature branch directly to Production. Correct release path is to reconcile the feature work with current `development/storefront-build`, run CI/regression checks, then explicitly approve and deploy the integrated release to Production. No production branch, domain alias, deployment, database, DNS, or billing settings were changed during this diagnosis.
- The custom domain is currently stale because Vercel Production is building from the initial `main` scaffold, not because the verified custom domain is detached. The user's report is confirmed.
