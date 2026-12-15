# NEXSORA — Expanded Neon migration readiness audit

Date: 2026-12-13
Repository: `Nexora-Apparel/nexsora-storefront`
Branch: `engineering/preview-sandbox-checkout`
Neon project: `purple-band-73189338`

## Scope and safety

This audit extended the existing migration-state classifier across the remaining Neon branches. It used read-only catalog queries only. No DDL, DML, credentials, connection strings, customer rows, or admin row contents were read. No branch was created, deleted, reset, renamed, or repurposed.

The classifier source is `docs/migration-state-classifier.sql` on the engineering branch. The ordered source manifest remains pinned to commit `32638a9c12957b2fe2454a94632051f4da37b1f8`; the migration Git blob IDs remain those recorded in `docs/migration-integrity-manifest.md`.

## Branch classification

| Branch | ID | 0005–0006 | 0007–0014 | Sequence | Notes |
|---|---|---|---|---|---|
| `main` | `br-sparkling-scene-aw9rrrrt` | not started | not started | not started | Default branch; endpoint exists. Production Vercel mapping remains independently unverified. |
| `preview/integration/release-reconciliation` | `br-orange-breeze-awq3191t` | applied | applied | applied | Populated Preview; not a rehearsal target. |
| `preview/engineering/preview-sandbox-checkout-seeded` | `br-odd-violet-awjrhy0d` | applied | applied | applied | Populated Preview; not a rehearsal target. |
| `preview/feat/resend-transactional-email` | `br-raspy-breeze-awtaqco2` | not started | applied | partial/unknown | Later migrations exist while 0005–0006 are absent. |
| `preview/integration/release-reconciliation-empty-backup-20261211` | `br-empty-glitter-awejm12e` | partial | applied | partial/unknown | 0005 is present, 0006 is absent, and later migrations are present. |
| `staging/release-migration-rehearsal-20261211` | `br-small-art-awox8h70` | not started | applied | partial/unknown | Later migrations exist while 0005–0006 are absent. |
| `preview/development/storefront-build` | `br-wandering-heart-aw72hnsu` | applied | partial | partial/unknown | 0013–0014 are absent after earlier migration effects. |
| `preview/feat/flutterwave-checkout-foundation` | `br-royal-sound-awqy9zec` | not started | not started | not started | Clean schema baseline, but this is an existing feature Preview branch, not a disposable rehearsal target. |
| `preview/engineering/preview-sandbox-checkout` | `br-green-boat-awyhoibv` | not started | not started | not started | Vercel-managed engineering Preview; active project environment, not a disposable rehearsal target. |
| `backup/pre-production-release-20261211` | `br-falling-term-awn0m8fz` | unavailable | unavailable | unavailable | Branch has no available endpoint; read-only classifier returned endpoint-not-found. |

## Endpoint and backup inventory

- Neon reports 10 active branches; the project is at its branch limit.
- Neon endpoint inventory contains no endpoint for `backup/pre-production-release-20261211`.
- Neon snapshot inventory returned no snapshots.
- The default `main` endpoint host matches the host already observed for the default branch, but the sensitive Vercel integration secret is not exposed by non-decrypting environment metadata. The exact Production `PGHOST` to Neon branch mapping is therefore not independently proven by this audit.
- Vercel Neon integration metadata confirms the store `nexsora-storefront-db` is connected to this Neon project and attached to the Vercel project for Preview and Production. This proves resource linkage, not the effective Production branch selected by the hidden runtime connection.

## Execution decision

**NO-GO for migration execution.** There is no verified disposable rehearsal branch, no available snapshot, and no proven Production endpoint mapping.

Do not:
- run migrations on `main`;
- use populated Preview or partial-schema branches as a substitute rehearsal target;
- reset, delete, or repurpose the Flutterwave feature Preview or any backup branch;
- enable Production checkout, order creation, admin bootstrap, or email;
- decrypt or print integration credentials.

## Next required actions

1. Owner explicitly selects a branch that may be deleted or repurposed, or obtains additional Neon branch capacity.
2. Obtain a genuinely disposable clone of the confirmed clean baseline and rehearse migrations 0005–0014 in order.
3. Verify exact postconditions, data invariants, and a restorable backup.
4. Independently prove the Vercel Production connection maps to the intended Neon branch without exposing credentials.
5. Obtain separate explicit release authorization before any Production migration.

## Result

Expanded read-only audit completed. No database writes, migrations, branch mutations, snapshots, Vercel environment changes, DNS changes, Production deployments, or payment changes occurred.


## Follow-up source-chain audit — 2026-12-15

The original branch classification above is a historical snapshot from 2026-12-13. The application migration chain has since expanded from 0014 to 0018:

- 0015 adds owner-managed social links to the homepage singleton.
- 0016 adds CJ product and variant mappings.
- 0017 adds destination-specific CJ shipping quote history.
- 0018 separates CJ warehouse inventory from factory inventory.

The current clean-baseline CI rehearsal must verify every migration 0001–0018, pin all 18 source blobs, and require the classifier sequence gate to report 18/18 applied. The older branch classifications in this document do not classify migrations 0015–0018 and must not be used as current branch state evidence.


## Follow-up source-chain audit — 2026-12-15 (migration 0019)

Migration 0019 was added after the 2026-12-13 branch classification snapshot. It seeds five published customer-facing policies only when a policy key is absent. The Production baseline was confirmed to have zero policy rows; the populated Preview already has five owner-managed published rows, which the migration preserves. The CI runner now verifies all 19 source files (0001–0019), and the read-only classifier covers the 15 release deltas (0005–0019). The historical branch classifications above do not include migration 0019.
