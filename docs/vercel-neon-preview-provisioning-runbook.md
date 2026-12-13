# Vercel Preview Provisioning — Neon Branch-Capacity Runbook

## Incident signature

Vercel deployment fails before the build container starts with:

- `BUILD_FAILED`
- `Resource provisioning failed`
- zero build events

For NEXSORA, the latest affected deployment is `dpl_5GNvF129tSNAu5Jn8ef9UanmG8wZ` on `diagnostics/shared-db-identity-clean`, commit `ed4313b920af7309bba7ab2c35522b1e4013ad11`.

## Confirmed account state (2026-12-13)

- Vercel team plan: Hobby.
- Neon integration plan: Free.
- Neon project: 10 active branches.
- Neon Free branch ceiling: 10 branches per project.
- The Neon Marketplace integration is installed and provisions database resources for Vercel deployments.
- The affected deployment has no build events, so the failure is upstream of application compilation.

This matches the documented Neon/Vercel failure mode where Preview branch creation is rejected at the Neon branch cap.

## Safe recovery path (no branch deletion, no paid upgrade)

1. In Vercel, open **Storage → the connected Neon database → Projects**.
2. Open the three-dot menu beside the NEXSORA project and choose **Update Project Connection**.
3. Before changing the connection, ensure the affected Preview branch has a branch-scoped `DATABASE_URL` that points to an existing non-production Neon branch. Do not point Preview at the Production branch.
4. In **Create database branch for deployment**, turn off **Preview** only. Keep the project/database connection itself in place; do not remove the project connection or uninstall Neon.
5. Keep Production environment variables and the Production database branch unchanged.
6. Redeploy the affected Preview branch once. Verify Vercel reaches the build phase and then READY.
7. Confirm the runtime database endpoint is the intended non-production endpoint before using the preview app.

When Preview branching is off, Neon documents that Preview deployments use the configured database environment variables instead of receiving a new per-deployment branch. A branch-scoped Preview variable can therefore keep the diagnostic branch isolated.

## Prohibited shortcuts

- Do not delete, reset, rename, or repurpose any Neon branch to make room without explicit owner selection.
- Do not disconnect the NEXSORA project from Neon; that removes integration-managed database environment variables.
- Do not uninstall the Neon integration; this can delete the Vercel-managed Neon organization and its data.
- Do not redeploy repeatedly while the branch-cap condition remains.
- Do not promote this diagnostic Preview to Production.

## Verification gates

- The new deployment must show build events (not zero events).
- Deployment must reach READY.
- Preview runtime must report the expected non-production Neon endpoint.
- Production domains, Production env vars, Production database, and payment settings must remain unchanged.

## References

- Neon Vercel-managed integration guide: https://github.com/neondatabase/website/blob/main/content/docs/guides/vercel-managed-integration.md
- Vercel community report confirming Neon Free branch-limit failures: https://community.vercel.com/t/neon-postgres-integration-provisioning-failure-blocking-vercel-preview-deployments/34640
