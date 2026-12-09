import { normalizeCart } from "./cart.js";

const STORAGE_KEY = "nexsora.cart.v1";
const CHANGE_EVENT = "nexsora:cart-change";

function getDefaultStorage() {
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function readCart(storage = getDefaultStorage()) {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    return normalizeCart(raw ? JSON.parse(raw) : []);
  } catch {
    return [];
  }
}

export function writeCart(items, storage = getDefaultStorage()) {
  const normalized = normalizeCart(items);
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // Private browsing or storage limits must not break shopping interactions.
  }
  if (typeof globalThis.dispatchEvent === "function" && typeof globalThis.CustomEvent === "function") {
    globalThis.dispatchEvent(new globalThis.CustomEvent(CHANGE_EVENT, { detail: normalized }));
  }
  return normalized;
}

export function subscribeToCart(callback) {
  if (typeof globalThis.addEventListener !== "function" || typeof callback !== "function") {
    return () => {};
  }
  const onChange = (event) => callback(normalizeCart(event.detail));
  const onStorage = (event) => {
    if (event.key === STORAGE_KEY) callback(readCart());
  };
  globalThis.addEventListener(CHANGE_EVENT, onChange);
  globalThis.addEventListener("storage", onStorage);
  return () => {
    globalThis.removeEventListener(CHANGE_EVENT, onChange);
    globalThis.removeEventListener("storage", onStorage);
  };
}

export function getCartItemCount(items) {
  return normalizeCart(items).reduce((count, item) => count + item.quantity, 0);
}
