# NEXSORA database setup

## Provisioning

The Neon integration is installed on the Vercel team, but this project does not yet have a Neon database resource attached. The Neon organisation is managed by Vercel, so direct Neon API project creation is rejected.

1. Open the [Neon Marketplace integration](https://vercel.com/marketplace/neon) while signed in to the Vercel account that owns `nexsora-storefront`.
2. Create a new Neon resource and attach it to the existing Vercel project `nexsora-storefront`. Do not create a second Vercel project.
3. Use the free plan unless Vercel presents a different mandatory plan. Preferred database region: AWS US East (`aws-us-east-1`); alternatively choose the nearest supported region to the intended application runtime.
4. Confirm that the integration adds a server-side Postgres connection variable to the Vercel project. Keep it encrypted and server-only; never prefix it with `NEXT_PUBLIC_` or expose it through `/api/config`.
5. Apply `database/migrations/0001_store_manager.sql` to the new database.
6. Verify the connection and schema before enabling any admin write endpoints.

## Required environment

- `DATABASE_URL`: Neon pooled or standard Postgres connection string, encrypted in Vercel and available only to server-side functions.

## Connectivity check

After attaching the Neon resource and setting `DATABASE_URL`, request `GET /api/db-health` on the deployment. A `200` response with `status: connected` confirms the serverless function can reach Postgres. A `503` response is intentionally generic and does not disclose provider errors or credentials. The endpoint is diagnostic only; it does not apply migrations or enable admin writes.

Do not add database credentials to GitHub, browser JavaScript, static HTML, or client-visible configuration.

## Migration

The first migration creates the owner/admin session tables, USD-only product and order tables, product image rights metadata, review moderation and verified-purchase fields, customer support inbox, policy records, and audit history.

No default admin account, customer data, products, reviews, or policy claims are seeded. The migration deliberately does not create public write permissions.

## Release gates

- Database connection verified from a server-side function.
- Migration applied successfully.
- Owner authentication and secure session handling implemented.
- CSRF protection, rate limiting, input validation, and audit logging tested.
- Product publish gate checks supplier, shipping, and image-rights verification.
- Paystack checkout remains disabled until its server-side initialize/callback/verification flow and USD settlement eligibility are confirmed.
