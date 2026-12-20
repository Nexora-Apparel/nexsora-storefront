# NEXSORA Production domain and release audit — 20 Dec 2026

## Verified Production data
- Production Neon branch: `br-sparkling-scene-aw9rrrrt`.
- Portable Mini Garment Steamer: `price_usd_cents=2999`, `compare_at_usd_cents=NULL`, `publish_status=draft`.
- The Store Manager's Production product row is therefore updated to USD 29.99.
- Product remains Draft; no publication action was performed.

## Vercel deployment findings
- The Vercel project has verified Production domains `shopnexsora.store`, `www.shopnexsora.store` (redirect to apex), and `nexsora-storefront.vercel.app`.
- The active Production deployment record points to `dpl_BzZPuTyV3fvaqszi29AfNwXTh1pR`. Its build log shows only two deployment files were uploaded. The Vercel deployment URL returns 404 for `/api/products`, `/api/checkout-status`, and `/shop/`.
- The custom domain root currently returns an older “COMING SOON” landing page. Its `/api/products`, `/api/checkout-status`, and `/shop/` paths return 404.
- A more recent Git-backed Production deployment, `dpl_ECqLQ1577CQr1ASy7pRjQ1xJnDp3` (main, commit `e54387c3775ba14ef1b2128878d176aa454e5feb`), serves the current monolithic storefront routes. Its checkout-status endpoint returns HTTP 200 with checkout disabled; its public product API currently returns an empty list because Production product rows are unpublished drafts.
- The approved engineering Preview deployment serves `/shop/` and `/api/products` successfully. It is connected to a separate Preview Neon branch and is not the Production catalogue.

## Release safety
- Production `NEXSORA_CHECKOUT_READY=false`.
- Production `NEXSORA_ORDER_CREATION_READY=false`.
- Production `PAYSTACK_NGN_ENABLED=false`.
- Production Flutterwave USD/NGN flags are false.
- No checkout activation, product publication, live charge, supplier order, production domain reassignment, or deployment promotion was performed.
- The production domain/deployment mismatch must be resolved through the planned release process after payment credentials are safely rotated and final release checks pass.
