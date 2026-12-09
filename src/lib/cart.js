/**
 * Cart utilities. Cart state stores product identifiers and quantities only.
 * Product names and prices must always come from the authoritative catalogue.
 */

export function normalizeCart(items) {
  if (!Array.isArray(items)) return [];

  const quantities = new Map();

  for (const item of items) {
    if (
      typeof item?.productId !== "string" ||
      !Number.isInteger(item.quantity) ||
      item.quantity < 1
    ) continue;

    quantities.set(
      item.productId,
      Math.min(99, (quantities.get(item.productId) ?? 0) + item.quantity)
    );
  }

  return [...quantities.entries()].map(([productId, quantity]) => ({
    productId,
    quantity,
  }));
}

export function addToCart(items, productId, quantity = 1) {
  if (typeof productId !== "string" || !productId.trim()) {
    throw new TypeError("A valid product ID is required.");
  }
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new TypeError("Quantity must be a positive integer.");
  }

  return normalizeCart([
    ...normalizeCart(items),
    { productId, quantity },
  ]);
}

export function updateCartQuantity(items, productId, quantity) {
  if (!Number.isInteger(quantity) || quantity < 0) {
    throw new TypeError("Quantity must be a non-negative integer.");
  }

  const next = normalizeCart(items).filter(
    (item) => item.productId !== productId
  );

  if (quantity > 0) next.push({ productId, quantity });
  return normalizeCart(next);
}

export function calculateCartSubtotal(items, catalogue) {
  const productsById = new Map(
    catalogue.map((product) => [product.id, product])
  );

  return normalizeCart(items).reduce((subtotal, item) => {
    const product = productsById.get(item.productId);

    if (
      !product ||
      product.active !== true ||
      !Number.isSafeInteger(product.priceUsdCents) ||
      product.priceUsdCents < 0
    ) return subtotal;

    return subtotal + product.priceUsdCents * item.quantity;
  }, 0);
}
