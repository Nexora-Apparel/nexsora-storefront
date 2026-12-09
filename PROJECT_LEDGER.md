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

### Verification status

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
- Build logs report `Build Completed` and `Deployment completed`. Production domain was not changed.
- Runtime HTTP/browser smoke tests could not be completed from this session because the preview host was not accessible to the web inspection client; READY confirms build/deployment, not end-to-end runtime behavior.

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
- Repeated HTTP smoke checks on the latest READY Preview: 15 paths checked; 10 returned expected HTTP 200, o…7083 tokens truncated…ly disabled; server-side payment initialization/callback/verification is not implemented; no order/customer message operations are fully connected in the admin overview.
- The current checkout status handler is only a fail-closed readiness/config endpoint and is not a payment processor. Existing UI uses USD throughout; Nigeria NGN localization and the future Squad international payment route are not implemented.
- Existing trust/policy editor supports shipping, returns, privacy, terms and contact content, but content must be accurate to verified US/EU supplier fulfilment and selected launch countries before publication.
- Existing review submission/moderation and DSers CSV workflow are implemented in source; DSers Channel App approval/API access remains pending. Do not represent either full DSers automation or payment processing as live.
- Public HTTP inspection of the new Preview URL could not be completed from the web inspection client; deployment READY confirms deployment state, not live functional acceptance. Prior ledger records a successful 15-path smoke test on an earlier Preview, but later code changes still require fresh runtime validation.
- No application source or Production config changed during this audit. This entry records findings only.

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
- Added migration 0006 to remove the database constraint that forced all three verification timestamps to be populated before publication. Existing timestamp values and product records are preserved; the publication path no longer writes fabricated verification timestamps.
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
- Source commits: `04fc14c625331f8887f636b1c301745b8648d581` (API handler), `998ab5f2429c1097b24f6eb90e9b792369dd0c97` (migration), `78a89473e2f78b98cb80514c4d3bea39b75d2dcc` (API route), `ff83847e18e73c54e3c8738f80466be61eaf8781` (admin UI), `0ac934000f36f9845c91b1357dac6962d5887626` (admin behaviour).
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
