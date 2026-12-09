/**
 * Authoritative product catalogue.
 *
 * Keep this list empty until real products, verified USD prices, images,
 * and stock status are supplied. Prices are integer cents.
 */
import { formatUsd } from "../lib/money.js";

export const products = Object.freeze([]);

export function getActiveProducts() {
  return products.filter((product) => product.active === true);
}

export function getProductBySlug(slug) {
  return getActiveProducts().find((product) => product.slug === slug) ?? null;
}

export { formatUsd };
