# NEXSORA CJ catalogue and mapping stage

This stage adds CJ account connectivity checks, catalogue search, product detail lookup, draft preparation and exact supplier-variant mapping inside the existing Store Manager.

## Operator workflow

1. Configure `CJ_API_KEY` as a server-only Vercel environment variable for Preview.
2. Sign in to the existing `/admin` Store Manager and use **Check CJ connection**.
3. Search the CJ catalogue using a destination country and maximum supplier price.
4. Inspect a result and choose **Prepare draft**. The product editor is populated with a private draft; retail price remains blank.
5. Review the description, supplier cost, variants, image rights and destination suitability. Upload an authorised image and descriptive alt text manually.
6. Save the product as a draft.
7. Reopen the saved product, load its CJ variants and map every NEXSORA variant to exactly one CJ variant.
8. Save the mapping. It remains `pending`; this stage does not mark it fulfilment-ready.

## Safety boundaries

- CJ credentials and access tokens remain server-side.
- Catalogue search and product detail are read-only.
- Draft preparation does not save a product until the owner uses the existing Save product action.
- Retail price is never inferred from supplier price.
- Supplier inventory values from catalogue search are not copied into the private stock field.
- Product images are not imported from CJ; image rights and upload remain owner-controlled.
- Exact one-to-one mapping is enforced, including duplicate CJ variant rejection.
- No CJ order creation, supplier payment, shipment submission, tracking sync, product publication or customer notification is implemented in this stage.
- Existing manual fulfilment remains the operational fallback.

## Destination support

The initial catalogue country selector includes US, GB, DE, AU, CA, NG, FR, IT, NL and BE. Nigeria is explicitly included. The CJ API may still return no listing or no variant for a particular destination.

## Required configuration

`CJ_API_KEY` is optional at build time. If it is absent, the connection endpoint reports `connected: false` and catalogue endpoints return a safe configuration error. Never put the key in browser JavaScript, repository files, customer-facing data or logs.

## Next engineering stage

Inventory refresh and destination freight quotes are deliberately excluded here. The Preview implementation's earlier product-level refresh endpoints reject products with more than one variant mapping, so they must be refactored to operate per mapping before being ported. No supplier-order or payment operation should be added until stock, landed cost, destination freight and the user's spending policy are verified.
