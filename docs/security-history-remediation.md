# Historical CJ URL token investigation

Date: 2026-12-22
Status: investigation in progress; no credential is declared safe or compromised by this note.

## Scope

The full-history Gitleaks workflow reports four `generic-api-key` matches associated with two historical CJ product URLs in `PROJECT_LEDGER.md`. The current audit branch has removed the query parameters from those two URLs. Older Git commits still contain the original query strings.

## Evidence collected

- The two CJ product IDs remain retrievable through the authenticated CJdropshipping connector when queried by product ID alone.
- CJ's official Product API documentation describes product lookup using a product identifier (such as `pid`) and authenticates API calls with the `CJ-Access-Token` request header. It does not document a `token` query parameter as part of the Product Details endpoint.
- Official reference: https://developers.cjdropshipping.com/en/api/api2/api/product.html
- Successful lookup by product ID establishes that the product records are accessible through the connected CJ account. It does not establish what the historical URL query token authorized, whether it was scoped, or whether it remains valid.

## Security classification

**Owner-classified as non-credential URL metadata; narrowly allowlisted.** The repository owner has explicitly stated that the historical CJ URL parameters are not application credentials and that sensitive application credentials are held in GitHub Secrets or Vercel environment variables. This is an owner attestation, not an independent CJ support confirmation. The exact identifier is allowlisted only when it appears in `PROJECT_LEDGER.md`; the default Gitleaks rules remain enabled, and no general UUID or documentation-path suppression is added.

CJ's public Product Details API documentation does not define this page URL query parameter. The repository owner's classification is used for this repository's scan configuration; if the owner later learns that the parameter grants access, remove the allowlist and treat it as an exposed credential.

## Required remediation sequence

1. Keep the exact-value allowlist limited to `PROJECT_LEDGER.md`; do not widen it to other paths or generic UUIDs.
2. Revisit the classification if CJ support or account behavior provides contrary evidence.
3. Re-run Gitleaks across all refs and full history and confirm the remaining default rules still detect unrelated credentials.
4. Keep Production deployment and payment/order feature gates unchanged during remediation.

## Explicit non-actions

- No CJ credentials or token values are stored in this document.
- No CJ token was revoked or rotated; the owner classifies the value as non-credential metadata.
- No Git history rewrite or force-push has been performed.
- No Production application or database changes were made.

## Clarification from repository owner — 2026-12-22

The repository owner confirms that application credentials and other sensitive configuration are stored in GitHub Secrets or Vercel environment variables, not embedded in application source code. The current PR-diff Gitleaks scan returned no leaks. The four full-history findings are not in application source files: they are historical query-string values attached to two CJ product URLs in the project ledger (documentation), repeated in two commits. The current audit branch has removed those query parameters from the ledger.

This distinction narrows the finding: there is no current source-code credential finding in the PR diff. The repository owner has classified the exact historical URL query value as non-credential metadata. Gitleaks suppresses it only for the exact value in `PROJECT_LEDGER.md`; all default rules remain active elsewhere. This owner attestation is the basis for repository handling and can be revisited if contrary evidence appears.

## Configuration handling

- Vercel environment-variable metadata was inspected with decryption disabled; secret values were not read or exposed.
- Runtime selects `PAYSTACK_SECRET_KEY` while `PAYSTACK_USE_LIVE_KEY=false`. The variable name and selection logic are confirmed; the stored credential value is intentionally not inspected.
- Do not paste secret values into GitHub issues, PR comments, project documentation, or chat.
