"use strict";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateCartInput(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    throw new TypeError("Cart must contain between 1 and 50 distinct lines");
  }
  const seen = new Set();
  return items.map((item) => {
    const productId = String(item?.productId || "");
    const variantId = item?.variantId == null || item.variantId === "" ? null : String(item.variantId);
    const quantity = item?.quantity;
    if (!UUID.test(productId) || (variantId !== null && !UUID.test(variantId))) {
      throw new TypeError("Cart contains an invalid product or variant identifier");
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new TypeError("Cart quantity must be an integer between 1 and 99");
    }
    const key = productId + ":" + (variantId || "");
    if (seen.has(key)) throw new TypeError("Cart contains duplicate product lines");
    seen.add(key);
    return { productId, variantId, quantity };
  });
}

function calculateAuthoritativeLines(cartInput, catalogueRows) {
  const cart = validateCartInput(cartInput);
  if (!Array.isArray(catalogueRows)) throw new TypeError("Catalogue rows are required");
  const products = new Map(catalogueRows.map(row => [String(row.id), row]));
  const lines = [];
  let subtotalUsdCents = 0;

  for (const item of cart) {
    const product = products.get(item.productId);
    if (!product || product.publish_status !== "published") {
      throw new Error("A selected product is unavailable");
    }
    let variant = null;
    let unitPrice = Number(product.price_usd_cents);
    const variants = Array.isArray(product.variants) ? product.variants : [];
    if (variants.length) {
      variant = variants.find(entry => entry && entry.id === item.variantId) || null;
      if (!variant) throw new Error("A selected product option is unavailable");
      unitPrice = Number(variant.priceUsdCents);
      if (variant.stockStatus !== "in-stock") throw new Error("A selected product option is out of stock");
    } else {
      if (item.variantId) throw new Error("This product does not have the selected option");
      if (product.stock_status !== "in-stock") throw new Error("A selected product is out of stock");
    }
    if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0) {
      throw new Error("A selected product has an invalid catalogue price");
    }
    const lineTotal = unitPrice * item.quantity;
    if (!Number.isSafeInteger(lineTotal)) throw new Error("Order amount exceeds supported limits");
    subtotalUsdCents += lineTotal;
    if (!Number.isSafeInteger(subtotalUsdCents) || subtotalUsdCents > 2147483647) {
      throw new Error("Order subtotal exceeds supported limits");
    }
    lines.push({
      productId: item.productId,
      productName: product.name,
      productSlug: product.slug,
      variantId: variant?.id || null,
      variantLabel: variant?.label || null,
      variantSku: variant?.sku || null,
      unitPriceUsdCents: unitPrice,
      quantity: item.quantity,
      lineTotalUsdCents: lineTotal
    });
  }
  return { lines, subtotalUsdCents };
}

module.exports = { validateCartInput, calculateAuthoritativeLines };
"use strict";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function validateCartInput(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > 50) {
    throw new TypeError("Cart must contain between 1 and 50 distinct lines");
  }
  const seen = new Set();
  return items.map((item) => {
    const productId = String(item?.productId || "");
    const variantId = item?.variantId == null || item.variantId === "" ? null : String(item.variantId);
    const quantity = item?.quantity;
    if (!UUID.test(productId) || (variantId !== null && !UUID.test(variantId))) {
      throw new TypeError("Cart contains an invalid product or variant identifier");
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new TypeError("Cart quantity must be an integer between 1 and 99");
    }
    const key = productId + ":" + (variantId || "");
    if (seen.has(key)) throw new TypeError("Cart contains duplicate product lines");
    seen.add(key);
    return { productId, variantId, quantity };
  });
}

function calculateAuthoritativeLines(cartInput, catalogueRows) {
  const cart = validateCartInput(cartInput);
  if (!Array.isArray(catalogueRows)) throw new TypeError("Catalogue rows are required");
  const products = new Map(catalogueRows.map(row => [String(row.id), row]));
  const lines = [];
  let subtotalUsdCents = 0;

  for (const item of cart) {
    const product = products.get(item.productId);
    if (!product || product.publish_status !== "published") {
      throw new Error("A selected product is unavailable");
    }
    let variant = null;
    let unitPrice = Number(product.price_usd_cents);
    const variants = Array.isArray(product.variants) ? product.variants : [];
    if (variants.length) {
      variant = variants.find(entry => entry && entry.id === item.variantId) || null;
      if (!variant) throw new Error("A selected product option is unavailable");
      unitPrice = Number(variant.priceUsdCents);
      if (variant.stockStatus !== "in-stock") throw new Error("A selected product option is out of stock");
    } else {
      if (item.variantId) throw new Error("This product does not have the selected option");
      if (product.stock_status !== "in-stock") throw new Error("A selected product is out of stock");
    }
    if (!Number.isSafeInteger(unitPrice) || unitPrice <= 0) {
      throw new Error("A selected product has an invalid catalogue price");
    }
    const lineTotal = unitPrice * item.quantity;
    if (!Number.isSafeInteger(lineTotal)) throw new Error("Order amount exceeds supported limits");
    subtotalUsdCents += lineTotal;
    if (!Number.isSafeInteger(subtotalUsdCents) || subtotalUsdCents > 2147483647) {
      throw new Error("Order subtotal exceeds supported limits");
    }
    lines.push({
      productId: item.productId,
      productName: product.name,
      productSlug: product.slug,
      variantId: variant?.id || null,
      variantLabel: variant?.label || null,
      variantSku: variant?.sku || null,
      unitPriceUsdCents: unitPrice,
      quantity: item.quantity,
      lineTotalUsdCents: lineTotal
    });
  }
  return { lines, subtotalUsdCents };
}

module.exports = { validateCartInput, calculateAuthoritativeLines };
