# NEXSORA migration-state classifier — verification results

Date: 2026-12-12  
Repository: `Nexora-Apparel/nexsora-storefront`  
Branch: `engineering/preview-sandbox-checkout`  
Classifier: `docs/migration-state-classifier.sql`  
Classifier commit: `8832b56bff12dfa1c4d6ab2284dfa56ae8d9fc85`

## Scope and safety

- The classifier is a single read-only PostgreSQL statement over `information_schema`, `pg_catalog`, and `to_regclass`.
- It performs no DDL/DML, reads no customer/admin row contents, and does not require connection-string or credential disclosure.
- It checks migration-specific schema markers, selected exact column types/nullability/defaults, constraints and indexes for migrations 0005–0014.
- It emits `not_started`, `applied_and_verified`, or `partial_or_unknown` per migration, plus a `SEQUENCE` gate. The sequence gate fails if a later migration is present while an earlier migration is not verified.
- This is schema verification, not a migration runner. The separate data invariants below must pass before any rehearsal or release. The classifier does not grant migration authorization.

## Live read-only results

Neon project: `purple-band-73189338`.

| Neon branch | 0005–0006 | 0007–0014 | Sequence gate | Interpretation |
|---|---|---|---|---|
| `main` / `br-sparkling-scene-aw9rrrrt` | not_started | not_started | applied_and_verified | Observed baseline is clean with respect to 0005–0014. This is the default branch; Production endpoint mapping is still a separate verification requirement. |
| `staging/release-migration-rehearsal-20261211` / `br-small-art-awox8h70` | not_started | applied_and_verified | partial_or_unknown | **Do not use as a clean rehearsal target.** Later schema exists while earlier migration effects are absent. |
| `preview/engineering/preview-sandbox-checkout-seeded` / `br-odd-violet-awjrhy0d` | applied_and_verified | applied_and_verified | applied_and_verified | Schema matches the ordered 0005–0014 chain. It is a populated Preview branch, not a disposable rehearsal target. |

## Additional data invariants (read-only)

The following checks were run only on the two populated branches. They return counts, not row contents.

| Branch | Homepage singleton rows | 0011 backfill candidates | USD snapshot mismatches | Negative payment snapshots |
|---|---:|---:|---:|---:|
| staging rehearsal | 1 | 0 | 0 | 0 |
| seeded Preview | 1 | 0 | 0 | 0 |

Definitions:
- Homepage singleton rows: rows with `homepage_content.id = true`; expected exactly one.
- 0011 backfill candidates: orders with `payment_total_minor = 0` and positive legacy `total_usd_cents`; expected zero after backfill.
- USD snapshot mismatches: orders with no FX snapshot where `payment_total_minor` differs from legacy USD cents; expected zero.
- Negative payment snapshots: any negative payment total/subtotal/shipping/tax minor-unit fields; expected zero.

The staging branch passes these sampled data invariants but still fails the ordered schema gate because migrations 0005 and 0006 are absent. Do not infer that it is safe to replay those migrations: branch provenance and the complete target baseline still require reconciliation.

## Neon branch-capacity blocker

The branch inventory currently reports 10 active branches. No branch was deleted, reset, renamed, or repurposed. The known branches include the default branch, Vercel-managed Preview, populated Preview, staging rehearsal, backups, and feature previews. The available evidence does not justify deleting any of them automatically.

The previous branch-creation attempt failed at the Neon branch limit. The blocker is therefore **not resolved by this classifier**; the classifier removes uncertainty about schema state but does not create capacity.

## Required next gates

1. Verify the exact Vercel Production database endpoint maps to the intended Neon branch without decrypting or printing credentials.
2. Obtain a genuinely disposable rehearsal branch. If Neon remains at its branch cap, the owner must explicitly select a disposable branch for deletion or arrange additional Neon capacity; do not delete a backup or active Preview by inference.
3. Rehearse migrations 0005–0014 in order on a clean clone of the confirmed baseline. Stop on the first error or any `partial_or_unknown` state.
4. Verify every postcondition, including full constraint/index definitions, homepage singleton row, payment backfill invariants, and restorable backup evidence.
5. Keep Production untouched until a separate explicit release authorization identifies the exact branch and migration set.

## Current disposition

**Classifier implemented and executed successfully against three Neon branches. Migration execution remains blocked.** No schema/data writes, Production changes, branch deletions, Vercel environment changes, payment changes, or DNS changes occurred during this verification.
