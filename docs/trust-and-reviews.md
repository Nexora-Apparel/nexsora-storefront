# NEXSORA Trust, Reviews and Customer Care

## Trust signals on the public storefront

Publish only claims that can be substantiated and kept current. The storefront should surface:

- Clear product specifications, real product photography and accurate availability.
- Destination-specific shipping costs, delivery estimates, tracking expectations and fulfilment terms before payment.
- A readable returns/refunds policy with eligibility, time limits and contact route.
- A privacy notice, terms of sale and cookie disclosures appropriate to the markets actually served.
- A verified support email and customer-care response expectations.
- Accurate payment-method and currency information. Do not say "secure", "protected", "guaranteed" or imply a payment feature is active unless the provider and implementation substantiate it.
- No fake urgency, fake stock counters, fabricated badges, invented awards or unsupported guarantees.

Do not publish customer logos, partner badges, certifications, trust seals or platform badges unless NEXSORA has permission and can verify the claim.

## Ratings and review rules

1. Reviews must originate from actual customer submissions.
2. A "Verified purchase" label is permitted only when the review can be matched to a completed order for that product.
3. Unmatched reviews may be labelled "Unverified" or held for moderation; they must never be represented as verified.
4. Ratings are integers from 1 to 5. Product average = sum of published ratings divided by count of published ratings. Show the review count beside the average and provide a rating distribution when enough reviews exist.
5. Do not seed the database with sample reviews, fabricated customer names, placeholder stars or fake review counts.
6. Do not silently edit customer review text. Moderation may publish, reject or flag content under a documented policy; preserve the original submission for audit.
7. The store owner may reply publicly. Store the reply and timestamp separately from the customer's review.
8. Provide a reporting path for abusive, irrelevant, fraudulent or privacy-invasive submissions.
9. Disclose any incentive for reviews and do not condition incentives on positive sentiment.
10. Keep customer personal data private. Public display names should be minimized and customers must not be exposed through order references or email addresses.

## Store Manager capabilities

The authenticated owner workspace is intended to support:

- Product create/edit/archive, image upload/replacement, USD price and compare-at price, category, description, stock status, and preview-before-publish.
- Review queue, rating filters, verified-purchase status, moderation actions, public owner replies and reply history.
- Customer support inbox with thread history, order context, internal notes, status and outbound replies through explicitly configured channels.
- Store policies and trust content editing.
- Audit history for changes to products, prices, policies and review moderation.

## Security requirements

- Owner authentication must be enforced server-side. Hiding a link or using noindex is not authentication.
- All admin API routes must require a valid owner session and enforce authorization on every request.
- Use secure, HttpOnly, SameSite cookies; CSRF protection for state-changing requests; rate limits; input validation; and audit logs.
- Never expose database credentials, Paystack secret keys, email credentials or storage write tokens to browser JavaScript.
- Store uploaded images in managed object storage; validate file type and size and use generated object keys.
- Customer messages and order data must not be publicly queryable.
- Use least-privilege database roles and row-level access policies where supported.
- Keep checkout disabled until payment initialization, callbacks, transaction verification, fulfilment and refund handling are implemented and tested.

## Current implementation status

The /admin/ route is a non-functional UI preview only. It is not a secured login and must not be used to enter passwords or customer data. Product, review and message actions are not connected to a database or API. Do not advertise reviews, ratings, trust badges or support response promises until the real systems and policies are live.
