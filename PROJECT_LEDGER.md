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
- Vercel Blob store status returned `available`; environment token variable was created for Preview, Production and Development.
- Source commits are present on the development branch.
- Runtime verification is **pending** because Vercel previously enforced the `api-deployments-free-per-day` limit (HTTP 402; retry window 24 hours). No deployment of this stage is claimed.
- No checkout or payment activation is included. Paystack USD settlement and fulfilment readiness remain separate launch gates.

## Next stage
1. Deploy the development branch when Vercel deployment quota permits.
2. Test owner login, create draft, upload a real permitted image, save and publish only after all checks.
3. Verify `/api/products`, `/shop/`, `/product/`, and `/cart/` in the deployed preview.
4. Implement review moderation and customer inbox after catalogue upload passes.
