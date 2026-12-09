/**
 * Public catalogue loaded from the server. Only published products with
 * persistent product images are returned by the public API.
 */
import { formatUsd } from "../lib/money.js";

let products = [];

export async function loadActiveProducts() {
  try {
    const response = await fetch("/api/products", { headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error("catalogue_unavailable");
    const data = await response.json();
    products = Array.isArray(data.products) ? data.products.filter((item) =>
      item && item.active === true && typeof item.id === "string" &&
      typeof item.image === "string" && /^https:\/\//i.test(item.image)
    ) : [];
  } catch {
    products = [];
  }
  return getActiveProducts();
}

export function getActiveProducts() {
  return products.filter((product) => product.active === true);
}

export function getProductBySlug(slug) {
  return getActiveProducts().find((product) => product.slug === slug) ?? null;
}

export { formatUsd };
