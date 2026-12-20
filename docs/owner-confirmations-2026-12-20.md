# NEXSORA owner confirmations — 20 Dec 2026

## Product imagery
- Owner confirms that the product images currently supplied for NEXSORA are verified and authorized for use.
- Do not require CJdropshipping supplier images, introduce CJ product images, or block publication solely because the current image metadata lacks a CJ-origin rights timestamp.
- Preserve the existing owner-supplied product imagery. Any future image replacement requires owner direction; supplier catalogue imagery is not an approved substitute.

## Payments
- Paystack remains the primary Nigerian checkout provider, using NGN.
- Retain the existing server-side Paystack transaction initialization, hosted checkout, verification, and signed webhook reconciliation implementation.
- The Paystack public and secret key values previously pasted into chat are not to be copied into source code, logs, Preview, or Production. The exposed secret must be rotated in Paystack before live use, then the replacement must be entered directly into Vercel's encrypted Production environment variable.
- Existing Production environment metadata confirms PAYSTACK_PUBLIC_KEY and PAYSTACK_SECRET_KEY entries exist. The current Production release gates remain closed:
  - NEXSORA_CHECKOUT_READY=false
  - NEXSORA_ORDER_CREATION_READY=false
  - PAYSTACK_NGN_ENABLED=false
- Flutterwave is not a substitute for Paystack for Nigerian payments. Keep the current international-provider integration separate.
- No live checkout, payment capture, or order creation is enabled by this note.

## Price correction already applied
- Portable Mini Garment Steamer production product price: USD 29.99.
- The obsolete compare-at price below the new selling price was cleared.
- Product remains Draft / unpublished pending the normal release process.
