"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");
const {
  EXPECTED_PRODUCT_ID, EXPECTED_CJ_PRODUCT_ID, EXPECTED_VARIANTS,
  buildStoreProductPayload, buildStoreVariantPayload, validateCjSupplierVariants, validateConnectionRows
} = require("../../../cj/store-product-connection");

const SHOP_ID = "2612140147420645500";
const DEFAULT_AREA = 1;
const LOGISTICS = "CJPacket SP Sensitive";
const OIL_SPRAYER_PRODUCT_ID = "10b3f1be-2c8e-4a6d-862a-118032970d02";

function responseRows(payload) {
  return Array.isArray(payload?.data?.list) ? payload.data.list : [];
}
module.exports = async (req, res) => {
  let stage = "request_validation";
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    stage = "admin_authentication";
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    const productId = text(req.body?.productId, 36);
    if (productId !== EXPECTED_PRODUCT_ID) return res.status(400).json({ ok: false, error: "unsupported_cj_connection_product" });

    const sql = database();
    stage = "nexsora_product_lookup";
    const products = await sql`
      SELECT p.id,p.name,p.description,p.price_usd_cents,p.dsers_sku,p.variants,
        (SELECT pi.public_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url
      FROM products p WHERE p.id=${productId} LIMIT 1
    `;
    if (!products.length || !products[0].image_url) return res.status(409).json({ ok: false, error: "nexsora_product_or_image_missing" });
    const product = products[0];
    const productPayload = buildStoreProductPayload(product, product.image_url);
    const variantPayload = buildStoreVariantPayload(product, product.image_url);

    stage = "exact_mapping_preflight";
    const mappings = await sql`
      SELECT id,store_variant_id,supplier_product_id,supplier_variant_id,supplier_variant_sku,supplier_cost_usd_cents,mapping_status
      FROM product_supplier_mappings
      WHERE product_id=${productId} AND supplier_code='cj' AND mapping_status <> 'disabled'
      ORDER BY supplier_variant_sku
    `;
    if (mappings.length !== EXPECTED_VARIANTS.size ||
        mappings.some(row => String(row.supplier_product_id) !== EXPECTED_CJ_PRODUCT_ID ||
          EXPECTED_VARIANTS.get(String(row.supplier_variant_sku)) !== String(row.store_variant_id) ||
          !["pending","verified"].includes(row.mapping_status))) {
      return res.status(409).json({ ok: false, error: "exact_dispenser_variant_mappings_required" });
    }

    stage = "cj_supplier_variant_identity_preflight";
    const supplierDetail = await cjRequest("/product/query?" + new URLSearchParams({ pid: EXPECTED_CJ_PRODUCT_ID }).toString());
    if (!validateCjSupplierVariants(supplierDetail?.data, mappings)) {
      return res.status(409).json({ ok: false, error: "cj_supplier_variant_identity_or_cost_changed" });
    }

    stage = "existing_cj_connection_check";
    const existing = await cjRequest("/product/conn/connection?" + new URLSearchParams({
      shopId: SHOP_ID, platformProductId: productId, page: "1", pageSize: "100"
    }).toString());
    const existingRows = responseRows(existing);
    const expected = mappings.map(row => ({
      platformProductId: productId,
      platformVariantId: String(row.store_variant_id),
      cjVariantId: String(row.supplier_variant_id)
    }));
    if (existingRows.length && !validateConnectionRows(existingRows, expected)) {
      return res.status(409).json({ ok: false, error: "conflicting_cj_connection_exists" });
    }

    if (!existingRows.length) {
      stage = "save_nexsora_product_to_cj";
      await cjRequest("/store/product/saveProduct", { method: "POST", body: { ...productPayload, shopId: SHOP_ID } });

      stage = "save_nexsora_variants_to_cj";
      const savedVariants = await cjRequest("/store/product/saveVariantBatch", {
        method: "POST", body: { shopId: SHOP_ID, variants: variantPayload }
      });
      const savedRows = Array.isArray(savedVariants?.data) ? savedVariants.data : [];
      if (savedRows.length !== variantPayload.length || savedRows.some(row => row.saveSuccess !== true)) {
        return res.status(502).json({ ok: false, error: "cj_store_variant_registration_incomplete", stage });
      }

      stage = "create_exact_cj_variant_connection";
      await cjRequest("/product/conn/connection", {
        method: "POST",
        body: {
          shopId: SHOP_ID,
          defaultArea: DEFAULT_AREA,
          logistics: LOGISTICS,
          cjProductId: EXPECTED_CJ_PRODUCT_ID,
          platformProductId: productId,
          sourceCountryCode: "CN",
          variantList: expected.map(item => ({
            cjVariantId: item.cjVariantId,
            platformVariantId: item.platformVariantId
          }))
        }
      });
    }

    stage = "verify_cj_connection";
    const verified = await cjRequest("/product/conn/connection?" + new URLSearchParams({
      shopId: SHOP_ID, platformProductId: productId, page: "1", pageSize: "100"
    }).toString());
    const verifiedRows = responseRows(verified);
    if (!validateConnectionRows(verifiedRows, expected)) {
      return res.status(502).json({
        ok: false, error: "cj_connection_verification_failed",
        expectedCount: expected.length, actualCount: verifiedRows.length
      });
    }

    stage = "verify_oil_sprayer_separation";
    const oil = await cjRequest("/product/conn/connection?" + new URLSearchParams({
      shopId: SHOP_ID, platformProductId: OIL_SPRAYER_PRODUCT_ID, page: "1", pageSize: "100"
    }).toString());
    const oilRows = responseRows(oil);
    if (oilRows.some(row => String(row.cjProductId) === EXPECTED_CJ_PRODUCT_ID)) {
      return res.status(409).json({ ok: false, error: "dispenser_still_connected_to_oil_sprayer" });
    }

    stage = "audit_write";
    await audit(sql, admin.id, "cj_api_store_product_connected", productId, {
      shop_id: SHOP_ID, cj_product_id: EXPECTED_CJ_PRODUCT_ID,
      variant_count: verifiedRows.length, default_area: DEFAULT_AREA,
      logistics: LOGISTICS, oil_sprayer_connection_count: oilRows.length
    });
    return res.status(200).json({
      ok: true, connected: true, verified: true,
      shopId: SHOP_ID, productId, cjProductId: EXPECTED_CJ_PRODUCT_ID,
      logistics: LOGISTICS, sourceCountryCode: "CN",
      connections: verifiedRows.map(row => ({
        platformVariantId: row.platformVariantId,
        cjVariantId: row.cjVariantId,
        cjSku: row.cjSku,
        logistics: row.logistics,
        sourceCountryCode: row.sourceCountryCode
      })),
      oilSprayerDispenserConnections: oilRows.filter(row => String(row.cjProductId) === EXPECTED_CJ_PRODUCT_ID).length
    });
  } catch (error) {
    const safe = String(error?.message || "cj_api_request_failed");
    console.error("[cj-api-store-connection] failed", {
      stage, reason: safe.slice(0, 120),
      cjCode: error?.cjCode || null, requestId: error?.cjRequestId || null
    });
    return res.status(502).json({
      ok: false, error: "cj_api_store_connection_failed", stage,
      cjCode: error?.cjCode || null, requestId: error?.cjRequestId || null
    });
  }
};
