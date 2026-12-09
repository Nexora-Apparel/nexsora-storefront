/**
 * Authoritative product catalogue.
 *
 * Keep this list empty until real products, verified USD prices, images,
 * and stock status are supplied. Prices are integer cents.
 */

export const products = Object.freeze([]);

export function getActiveProducts() {
  return products.filter((product) => product.active === true);
}

export function getProductBySlug(slug) {
  return getActiveProducts().find((product) => product.slug === slug) ?? null;
}

export function formatUsd(amountInCents) {
  if (!Number.isSafeInteger(amountInCents) || amountInCents < 0) {
    throw new TypeError("USD amount must be a non-negative integer in cents.");
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amountInCents / 100);
}
