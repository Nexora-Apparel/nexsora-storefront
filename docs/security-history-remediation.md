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

**Unresolved.** Do not add a broad Gitleaks allowlist for these matches. Do not label the values false positives solely because the product IDs are public or the product records can be retrieved independently.

The values may be URL-share metadata, scoped share credentials, or another opaque identifier. Their semantics and revocation status have not been verified by CJ documentation or the account owner.

## Required remediation sequence

1. Ask CJ support or verify in the CJ account whether the historical product-share URL token is an authorization credential, whether it is still valid, and whether it can be revoked or regenerated.
2. If it is a credential or its authorization semantics cannot be established, revoke/regenerate it where supported and treat the historical value as exposed.
3. After revocation, coordinate a controlled Git history rewrite to remove the exact historical query strings from all affected commits and refs. Preserve a backup outside the public repository, coordinate the force-push with all collaborators and automation, and invalidate affected cached clones/forks where possible.
4. Re-run Gitleaks across all refs and full history. Do not merge the security-audit PR until the findings are resolved or conclusively classified with narrowly scoped evidence.
5. Keep Production deployment and payment/order feature gates unchanged during remediation.

## Explicit non-actions

- No CJ credentials or token values are stored in this document.
- No CJ token was revoked or rotated during this investigation.
- No Git history rewrite or force-push has been performed.
- No Production application or database changes were made.

## Clarification from repository owner — 2026-12-22

The repository owner confirms that application credentials and other sensitive configuration are stored in GitHub Secrets or Vercel environment variables, not embedded in application source code. The current PR-diff Gitleaks scan returned no leaks. The four full-history findings are not in application source files: they are historical query-string values attached to two CJ product URLs in the project ledger (documentation), repeated in two commits. The current audit branch has removed those query parameters from the ledger.

This distinction narrows the finding: there is no current source-code credential finding in the PR diff. It does not, by itself, prove that the historical URL query values were non-authorizing or safe to leave in public Git history. Keep the historical URL-token classification separate from the audit of application secrets stored in GitHub/Vercel configuration.

## Configuration handling

- Vercel environment-variable metadata was inspected with decryption disabled; secret values were not read or exposed.
- Runtime selects `PAYSTACK_SECRET_KEY` while `PAYSTACK_USE_LIVE_KEY=false`. The variable name and selection logic are confirmed; the stored credential value is intentionally not inspected.
- Do not paste secret values into GitHub issues, PR comments, project documentation, or chat.
