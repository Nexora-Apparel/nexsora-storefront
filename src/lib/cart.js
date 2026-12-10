/**
 * Cart utilities. Cart state stores product and optional variant identifiers only.
 * Names and all prices are resolved from the authoritative server catalogue.
 */
export function normalizeCart(items) {
  if (!Array.isArray(items)) return [];
  const quantities = new Map();
  for (const item of items) {
    if (typeof item?.productId !== "string" || !item.productId.trim() ||
        !Number.isInteger(item.quantity) || item.quantity < 1) continue;
    const variantId = typeof item.variantId === "string" && item.variantId.trim() ? item.variantId : null;
    const key = item.productId + ":" + (variantId || "");
    quantities.set(key, {
      productId: item.productId,
      variantId,
      quantity: Math.min(99, (quantities.get(key)?.quantity ?? 0) + item.quantity)
    });
  }
  return [...quantities.values()];
}

export function addToCart(items, productId, quantity = 1, variantId = null) {
  if (typeof productId !== "string" || !productId.trim()) throw new TypeError("A valid product ID is required.");
  if (!Number.isInteger(quantity) || quantity < 1) throw new TypeError("Quantity must be a positive integer.");
  if (variantId !== null && typeof variantId !== "string") throw new TypeError("A valid variant ID is required.");
  return normalizeCart([...normalizeCart(items), { productId, variantId, quantity }]);
}

export function updateCartQuantity(items, productId, quantity, variantId = null) {
  if (!Number.isInteger(quantity) || quantity < 0) throw new TypeError("Quantity must be a non-negative integer.");
  const next = normalizeCart(items).filter(item => !(item.productId === productId && item.variantId === variantId));
  if (quantity > 0) next.push({ productId, variantId, quantity });
  return normalizeCart(next);
}

export function getCartLinePrice(item, catalogue) {
  const product = catalogue.find(entry => entry.id === item.productId);
  if (!product || product.active !== true) return null;
  if (Array.isArray(product.variants) && product.variants.length) {
    const variant = product.variants.find(entry => entry.id === item.variantId);
    if (!variant || !Number.isSafeInteger(variant.priceUsdCents) || variant.stockStatus !== "in-stock") return null;
    return { product, variant, priceUsdCents: variant.priceUsdCents, available: variant.stockStatus === "in-stock" };
  }
  if (item.variantId || !Number.isSafeInteger(product.priceUsdCents) || product.stockStatus !== "in-stock") return null;
  return { product, variant: null, priceUsdCents: product.priceUsdCents, available: product.stockStatus === "in-stock" };
}

export function calculateCartSubtotal(items, catalogue) {
  return normalizeCart(items).reduce((subtotal, item) => {
    const line = getCartLinePrice(item, catalogue);
    return line?.available ? subtotal + line.priceUsdCents * item.quantity : subtotal;
  }, 0);
}
