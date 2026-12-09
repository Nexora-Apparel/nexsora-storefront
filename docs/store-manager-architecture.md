# NEXSORA Store Manager Architecture

## Owner-facing modules

- Overview: operational counts from persisted orders, products, reviews and support conversations.
- Products: authoritative product catalogue CRUD, image upload, USD pricing, inventory/availability, draft preview and publish/archive workflow.
- Reviews: pending/published/flagged queue, rating distribution, verified-order matching, moderation audit and public owner replies.
- Customer inbox: email/contact form/WhatsApp channel integration, thread ownership, status, internal notes and sent-message history.
- Trust centre: shipping, returns, privacy, terms, support details and payment disclosures.
- Settings: owner account, markets, currency, integrations and audit history.

## Data model

Use a managed PostgreSQL database with migrations for:
- admin_users and admin_sessions
- products and product_images
- orders and order_items
- reviews and review_replies
- support_threads and support_messages
- store_policies
- audit_events

Product price is stored in integer USD cents. Public catalogue reads expose only approved public fields. Supplier costs, evidence URLs, customer information, internal notes and credentials remain server-side.

## API boundary

Proposed protected endpoints:
- GET/POST /api/admin/products
- GET/PATCH/DELETE /api/admin/products/:id
- POST /api/admin/uploads
- GET/PATCH /api/admin/reviews
- POST /api/admin/reviews/:id/reply
- GET /api/admin/messages
- POST /api/admin/messages/:id/reply
- GET/PATCH /api/admin/policies
- GET /api/admin/audit

Every endpoint must verify the owner session server-side. Validate request bodies and enforce CSRF protection, rate limits, audit logging and least-privilege database access.

## Required deployment configuration

- PostgreSQL connection string, stored only as a Vercel server-side environment variable.
- Owner authentication issuer/secret and allowed owner identity.
- Object storage upload credentials, server-side only.
- Outbound email provider credentials if email replies are enabled.
- WhatsApp Business API credentials only if that channel is explicitly configured.

## Current blocker

The Neon connector reports that the account's Neon organization is managed by Vercel and blocks direct project creation through the Neon API. The Vercel project currently has a Neon Marketplace integration installed but no database resource selected for this storefront. The next setup step is provisioning a database through the Vercel Marketplace integration or selecting an approved database provider, then adding its server-side connection string to the Vercel project. Until that exists, do not implement fake persistence or expose admin write routes.

## Security acceptance criteria

- Unauthenticated requests to all admin APIs return 401/403.
- Authenticated owner can CRUD draft products and publish only after validation.
- Public product API never returns supplier costs, supplier URLs, customer PII or internal notes.
- Review average and count are computed from published genuine reviews only.
- Verified-purchase status is derived from a completed matching order, never from a browser-supplied boolean.
- Replies are recorded with author and timestamp.
- Every price, inventory, policy and moderation change has an audit event.
- Uploads reject unexpected file types, excessive sizes and untrusted remote URLs.
