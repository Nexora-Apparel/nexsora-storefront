# NEXSORA supplier integration decision

## Decision
Use CJdropshipping as the preferred supplier and fulfilment candidate for new products. Keep DSers/AliExpress as a dormant fallback for products that CJ cannot source competitively. This is a supplier-layer decision only: do not replace the NEXSORA monolith, Store Manager, checkout, payments, order schema, or customer-facing storefront.

## Why CJ is the preferred candidate
- CJ publishes an official API and a remote MCP server documented for ChatGPT.
- CJ's API supports product and variant lookup, stock checks, freight calculation, order creation, logistics tracking, and logistics webhooks.
- CJ can source products and provide its own fulfilment/logistics options; DSers primarily coordinates supplier selection and ordering across supported marketplaces.
- CJ's MCP tool list includes product search, SKU details, order lists, freight calculation, logistics timeliness, warehouse lookup, order creation, and order logs.

This does not establish that CJ will be cheaper or faster for every SKU or destination. Each product must pass a destination-specific landed-cost and delivery check.

## Required product qualification
Before a product is listed or ordered, record:
- CJ product ID and variant/SKU mapping.
- Product price and available inventory for the selected variant.
- Destination country and eligible warehouse.
- Freight quote, logistics method, tracking support, and current estimated delivery window.
- Landed supplier cost = product cost + shipping + any required service/handling charges.
- Margin against NEXSORA's current selling price.
- Evidence that the listing images/specifications match the actual variant.

Do not list or buy a product solely because its catalogue price is low. The user's historic sourcing target is supplier cost below USD 20; evaluate total landed cost separately and do not silently absorb an uneconomic shipping charge.

## Order lifecycle and spending boundary
1. A NEXSORA order must first be payment-verified.
2. Match every order line to an approved CJ product/variant mapping.
3. Check current stock, destination freight and delivery estimate.
4. Prepare the CJ order and show the payable amount before any supplier payment.
5. Do not spend from a CJ wallet, card, or other payment source unless the merchant has explicitly authorised that purchase/spend policy. A standing instruction to update NEXSORA fulfilment is not by itself permission to make supplier payments.
6. After CJ confirms dispatch and supplies a carrier/tracking number, update the NEXSORA order through the assistant fulfilment API.
7. Only move NEXSORA to shipped when a real tracking number is saved. Mark delivered only on reliable delivery confirmation.
8. Store the CJ order reference and shipment data in private fulfilment fields and preserve the audit trail.

## ChatGPT access path
CJ documents a remote MCP connection for ChatGPT:
- Create an MCP token in the merchant's CJ account.
- Add a ChatGPT app using CJ's documented remote MCP URL and no additional auth mode.
- Use that connected app for CJ product/order/logistics tools.

This is a one-time account connection, not an order-by-order approval prompt. It may need to be reconnected if the CJ MCP token expires or is revoked. Do not put the MCP token in source control, chat messages, storefront JavaScript, logs, or customer-visible fields.

## NEXSORA implementation boundaries
- Keep the existing monolithic application and database.
- Keep the existing assistant fulfilment endpoint as the single NEXSORA order-update path.
- Add a provider adapter only when CJ account access and a real product mapping are available.
- Never let a CJ order or webhook mark an unrelated NEXSORA order shipped; correlate using a stored immutable NEXSORA order ID and CJ order ID.
- Make webhook processing idempotent and verify provider signatures/tokens before changing order state.
- Preserve manual fulfilment as a fallback when CJ is unavailable or a SKU is not mapped.
- Do not enable automatic supplier payment or auto-order placement by default.

## Rollout sequence
1. Connect the CJ remote MCP app once and verify login status.
2. Research the current NEXSORA catalogue against CJ product and variant data.
3. Compare landed cost and shipping to target markets (US, UK, EU, Australia, Nigeria).
4. Choose one low-risk test SKU and verify a sandbox/test order path.
5. Implement provider-neutral product mapping and CJ order-reference persistence.
6. Test stock, freight, order creation, tracking retrieval, duplicate webhook handling, and NEXSORA audit events.
7. Enable production supplier ordering only after the test flow is proven and spending rules are explicitly configured.

## Official references
- CJ API development flow: https://developers.cjdropshipping.com/en/api/start/development.html
- CJ order synchronization: https://developers.cjdropshipping.com/en/api/start/Orders-Synchronization-Processing.html
- CJ ChatGPT MCP setup and tool catalogue: https://developers.cjdropshipping.com/en/api/api2/mcp.html
- DSers plans and feature comparison: https://www.dsers.com/pricing
