# NEXSORA Storefront — Project Ledger

Updated: 2026-12-09
Repository: `Nexora-Apparel/nexsora-storefront`
Active branch: `development/storefront-build`
Production domain: `https://nexsora-storefront.vercel.app`

## Stage: Customer support and live catalogue foundation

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
- The failed Vercel build identified the Hobby plan cap of 12 Serverless Functions per deployment.
- Reduced the API function count to 11: public checkout-status is rewritten to the config function; public policies is served by the shared products/data function; the unused diagnostic `api/db-health.js` endpoint was removed.
- Added `vercel.json` rewrites for the legacy public endpoint URLs, preserving the storefront clients.
- Verified repository API function file count: 11 (2 root API files + 5 auth + 1 admin policies + 3 product management).

### Validation automation
- Added `.github/workflows/validate-storefront.yml` to run Node syntax checks over serverless API files, browser modules and the admin script.
- GitHub Actions has not produced a run for this commit; no CI pass is claimed.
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
- Current API function count is 11, below the Hobby-plan limit of 12.
- Runtime verification is **pending**. The most recent attempted build failed because the previous branch contained more than 12 serverless functions. The API count has since been reduced to 11, but a new deployment has not yet been confirmed. Vercel also previously enforced the `api-deployments-free-per-day` limit (HTTP 402; retry window 24 hours).
- No checkout or payment activation is included. Paystack USD settlement and fulfilment readiness remain separate launch gates.

Current development branch HEAD: `e535592792796c13566530fbc66f1be900492548`.

## Next stage
1. Deploy the development branch when Vercel deployment quota permits.
2. Test owner login, create draft, upload a real permitted image, save and publish only after all checks.
3. Verify `/api/products`, `/shop/`, `/product/`, and `/cart/` in the deployed preview.
4. Implement review moderation and customer inbox after catalogue upload passes.
