"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, database } = require("../../../admin-products");

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;
    const sql = database();
    const rows = await sql`
      SELECT
        current_database() AS database_name,
        current_schema() AS schema_name,
        current_setting('neon.branch_id', true) AS neon_branch_id,
        current_setting('neon.project_id', true) AS neon_project_id,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='products' AND column_name='variants'
        ) AS product_variants_column_exists,
        EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema='public' AND table_name='products' AND column_name='supplier_stock_quantity'
        ) AS supplier_stock_column_exists,
        to_regclass('public.product_supplier_mappings') IS NOT NULL AS cj_mapping_table_exists
    `;
    const identity = rows[0] || {};
    if (!identity.neon_branch_id || !identity.neon_project_id) {
      return res.status(503).json({ ok: false, error: "neon_identity_unavailable" });
    }
    return res.status(200).json({ ok: true, identity });
  } catch {
    return res.status(503).json({ ok: false, error: "database_identity_unavailable" });
  }
};
