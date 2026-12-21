"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, audit, text, database } = require("../../../admin-products");
const { cjRequest } = require("../../../cj/client");
const { normalizeStoreVariants, normalizeStoreMappings, getNativeConnectionConfig, selectDispatchOrigin, buildStoreProductPayload, buildStoreVariantPayload, validateCjSupplierVariants, validateConnectionRows } = require("../../../cj/store-product-connection");

const SHOP_ID = "2612140147420645500";
function responseRows(payload) { return Array.isArray(payload?.data?.list) ? payload.data.list : []; }

module.exports = async (req, res) => {
  let stage = "request_validation";
  setSecurityHeaders(res);
  if (req.method !== "POST") return rejectMethod(res, ["POST"]);
  try {
    stage = "admin_authentication";
    const admin = await requireAdmin(req, res, true);
    if (!admin) return;
    const productId = text(req.body?.productId, 36);
    if (!/^[0-9a-f-]{36}$/i.test(productId)) return res.status(400).json({ ok: false, error: "invalid_product_id" });

    const sql = database();
    stage = "nexsora_product_lookup";
    const products = await sql`
      SELECT p.id,p.name,p.description,p.price_usd_cents,p.dsers_sku,p.variants,
        (SELECT pi.public_url FROM product_images pi WHERE pi.product_id=p.id ORDER BY pi.sort_order LIMIT 1) AS image_url
      FROM products p WHERE p.id=${productId} LIMIT 1
    `;
    if (!products.length || !products[0].image_url) return res.status(409).json({ ok: false, error: "nexsora_product_or_image_missing" });
    const product = products[0];
    const explicitVariants = Array.isArray(product.variants) ? product.variants : [];
    const storeVariants = normalizeStoreVariants(product);
    product.variants = storeVariants;

    stage = "exact_mapping_preflight";
    const mappings = await sql`
      SELECT id,store_variant_id,supplier_product_id,supplier_product_sku,supplier_variant_id,
        supplier_variant_sku,supplier_cost_usd_cents,mapping_status,warehouse_country
      FROM product_supplier_mappings
      WHERE product_id=${productId} AND supplier_code='cj' AND mapping_status <> 'disabled'
      ORDER BY supplier_variant_sku
    `;
    const normalizedMappings = normalizeStoreMappings({ ...product, variants: explicitVariants }, mappings);
    if (!normalizedMappings) return res.status(409).json({ ok: false, error: "exact_cj_variant_mappings_required",
      reason: "A product without explicit options requires exactly one default-option supplier mapping." });
    const expectedStoreIds = new Set(storeVariants.map(v => String(v.id)));
    if (normalizedMappings.length !== expectedStoreIds.size ||
        normalizedMappings.some(row => !expectedStoreIds.has(String(row.store_variant_id)) ||
          !["pending","verified"].includes(row.mapping_status) ||
          !row.supplier_product_id || !row.supplier_product_sku ||
          !row.supplier_variant_id || !row.supplier_variant_sku ||
          row.supplier_cost_usd_cents == null) ||
        new Set(normalizedMappings.map(row => String(row.store_variant_id))).size !== expectedStoreIds.size ||
        new Set(normalizedMappings.map(row => String(row.supplier_product_id))).size !== 1) {
      return res.status(409).json({ ok: false, error: "exact_cj_variant_mappings_required" });
    }
    const mappingsForRegistration = normalizedMappings;
    const cjProductId = String(mappingsForRegistration[0].supplier_product_id);
    const cjProductSku = String(mappingsForRegistration[0].supplier_product_sku);
    if (mappingsForRegistration.some(row => String(row.supplier_product_id) !== cjProductId ||
        String(row.supplier_product_sku) !== cjProductSku)) {
      return res.status(409).json({ ok: false, error: "mixed_cj_supplier_products_not_allowed" });
    }
    stage = "cj_supplier_variant_identity_preflight";
    const supplierDetail = await cjRequest("/product/query?" + new URLSearchParams({ pid: cjProductId }).toString());
    if (!validateCjSupplierVariants(supplierDetail?.data, mappingsForRegistration, cjProductId, cjProductSku)) {
      return res.status(409).json({ ok: false, error: "cj_supplier_variant_identity_or_cost_changed" });
    }

    stage = "cj_inventory_dispatchability_preflight";
    const inventoryPayload = await cjRequest("/product/stock/getInventoryByPid?" + new URLSearchParams({ pid: cjProductId }).toString());
    const dispatchStock = selectDispatchOrigin(inventoryPayload?.data, mappingsForRegistration);
    if (!dispatchStock) {
      return res.status(409).json({ ok: false, error: "cj_variants_not_dispatchable_from_a_common_supported_origin",
        reason: "Every mapped CJ variant must have CJ-warehouse or factory stock in at least one common supported warehouse region." });
    }
    const origin = dispatchStock.countryCode;
    const connectionConfig = getNativeConnectionConfig(origin);
    if (!connectionConfig) {
      return res.status(409).json({ ok: false, error: "native_connection_logistics_not_verified_for_selected_origin",
        originCountry: origin, supportedOrigins: ["CN", "US"] });
    }

    stage = "existing_cj_connection_check";
    const existing = await cjRequest("/product/conn/connection?" + new URLSearchParams({
      shopId: SHOP_ID, platformProductId: productId, page: "1", pageSize: "100"
    }).toString());
    const existingRows = responseRows(existing);
    const expected = mappingsForRegistration.map(row => ({
      platformProductId: productId, platformVariantId: String(row.store_variant_id),
      cjVariantId: String(row.supplier_variant_id)
    }));
    if (existingRows.length && !validateConnectionRows(existingRows, expected, cjProductId)) {
      return res.status(409).json({ ok: false, error: "conflicting_cj_connection_exists" });
    }

    if (!existingRows.length) {
      stage = "save_nexsora_product_to_cj";
      const productPayload = buildStoreProductPayload(product, product.image_url);
      await cjRequest("/store/product/saveProduct", { method: "POST", body: { ...productPayload, shopId: SHOP_ID } });

      stage = "save_nexsora_variants_to_cj";
      product._cjMappings = mappingsForRegistration;
      const variantPayload = buildStoreVariantPayload(product, product.image_url, supplierDetail?.data);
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
          shopId: SHOP_ID, defaultArea: connectionConfig.defaultArea, logistics: connectionConfig.logistics,
          cjProductId, platformProductId: productId, sourceCountryCode: origin,
          variantList: expected.map(item => ({ cjVariantId: item.cjVariantId, platformVariantId: item.platformVariantId }))
        }
      });
    }

    stage = "verify_cj_connection";
    const verified = await cjRequest("/product/conn/connection?" + new URLSearchParams({
      shopId: SHOP_ID, platformProductId: productId, page: "1", pageSize: "100"
    }).toString());
    const verifiedRows = responseRows(verified);
    if (!validateConnectionRows(verifiedRows, expected, cjProductId)) {
      return res.status(502).json({ ok: false, error: "cj_connection_verification_failed",
        expectedCount: expected.length, actualCount: verifiedRows.length });
    }

    if (explicitVariants.length === 0) {
      stage = "persist_default_variant_mapping";
      for (const mapping of mappingsForRegistration) {
        await sql`UPDATE product_supplier_mappings
          SET store_variant_id=${productId}, updated_at=now()
          WHERE id=${mapping.id} AND store_variant_id IS NULL`;
      }
      const persisted = await sql`SELECT COUNT(*)::int AS count FROM product_supplier_mappings
        WHERE product_id=${productId} AND supplier_code='cj' AND mapping_status <> 'disabled'
          AND store_variant_id=${productId}`;
      if (Number(persisted[0]?.count || 0) !== mappingsForRegistration.length) {
        return res.status(502).json({ ok: false, error: "default_variant_mapping_persistence_failed",
          expectedCount: mappingsForRegistration.length, actualCount: Number(persisted[0]?.count || 0) });
      }
    }

    stage = "audit_write";
    await audit(sql, admin.id, "cj_api_store_product_connected", productId, {
      shop_id: SHOP_ID, cj_product_id: cjProductId, cj_product_sku: cjProductSku,
      variant_count: verifiedRows.length, implicit_default_variant: explicitVariants.length === 0,
      default_area: connectionConfig.defaultArea, logistics: connectionConfig.logistics, source_country: origin,
      dispatch_stock: { total: dispatchStock.total, cj: dispatchStock.cj, factory: dispatchStock.factory, variant_count: dispatchStock.variantCount }
    });
    return res.status(200).json({
      ok: true, connected: true, verified: true, shopId: SHOP_ID, productId,
      cjProductId, cjProductSku, logistics: connectionConfig.logistics, defaultArea: connectionConfig.defaultArea, sourceCountryCode: origin,
      dispatchStock: { total: dispatchStock.total, cj: dispatchStock.cj, factory: dispatchStock.factory, variantCount: dispatchStock.variantCount },
      connections: verifiedRows.map(row => ({
        platformVariantId: row.platformVariantId, cjVariantId: row.cjVariantId,
        cjSku: row.cjSku, logistics: row.logistics, sourceCountryCode: row.sourceCountryCode
      }))
    });
  } catch (error) {
    const safe = String(error?.message || "cj_api_request_failed");
    console.error("[cj-api-store-connection] failed", {
      stage, reason: safe.slice(0, 120), cjCode: error?.cjCode || null, requestId: error?.cjRequestId || null
    });
    return res.status(502).json({ ok: false, error: "cj_api_store_connection_failed", stage,
      cjCode: error?.cjCode || null, requestId: error?.cjRequestId || null });
  }
};
