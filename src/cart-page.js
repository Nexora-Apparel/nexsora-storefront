import { mountWhatsAppContact } from "./lib/whatsapp.js";

import { loadActiveProducts, isCatalogueLoaded, formatUsd } from "./data/products.js";
import { calculateCartSubtotal, updateCartQuantity, getCartLinePrice } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const lines = document.querySelector("#cart-lines");
const empty = document.querySelector("#cart-empty");
const summary = document.querySelector("#cart-summary");
const subtotal = document.querySelector("#cart-subtotal");
const checkoutButton = document.querySelector("#checkout-button");
const checkoutNote = document.querySelector("#checkout-note");
const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

let cart = readCart();
let catalogue = [];
const updateHeader = () => document.querySelectorAll(".cart-count").forEach((node) => {
  node.textContent = String(getCartItemCount(cart));
});

function render() {
  updateHeader();
  if (!isCatalogueLoaded()) {
    lines.textContent = "Your saved bag is waiting for the catalogue to reconnect. Refresh this page shortly.";
    empty.hidden = true;
    summary.hidden = true;
    return;
  }
  const byId = new Map(catalogue.map((product) => [product.id, product]));
  const valid = cart.filter((item) => Boolean(getCartLinePrice(item, catalogue)));
  if (valid.length !== cart.length) cart = writeCart(valid);
  lines.replaceChildren();
  empty.hidden = valid.length > 0;
  summary.hidden = valid.length === 0;

  for (const item of valid) {
    const line = getCartLinePrice(item, catalogue);
    const product = line.product;
    const row = document.createElement("article");
    row.className = "cart-line";
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.imageAlt;
    const detail = document.createElement("div");
    detail.className = "cart-line-detail";
    const name = document.createElement("h2");
    name.textContent = product.name;
    const price = document.createElement("p");
    price.textContent = formatUsd(line.priceUsdCents);
    if (line.variant) {
      const variant = document.createElement("small");
      variant.className = "cart-variant-label";
      variant.textContent = "Option: " + line.variant.label;
      detail.append(name, variant, price);
    } else {
      detail.append(name, price);
    }
    if (!line.available) {
      const unavailable = document.createElement("small");
      unavailable.className = "cart-unavailable";
      unavailable.textContent = "Currently unavailable — this item is excluded from the subtotal.";
      detail.append(unavailable);
    }
    const quantity = document.createElement("label");
    quantity.textContent = "Quantity ";
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Quantity for ${product.name}`);
    for (let n = 1; n <= 10; n++) {
      const option = document.createElement("option");
      option.value = String(n);
      option.textContent = String(n);
      option.selected = n === item.quantity;
      select.append(option);
    }
    select.addEventListener("change", () => {
      cart = writeCart(updateCartQuantity(cart, item.productId, Number(select.value), item.variantId));
      render();
    });
    quantity.append(select);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "cart-remove";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      cart = writeCart(updateCartQuantity(cart, item.productId, 0, item.variantId));
      render();
    });
    detail.append(quantity, remove);
    const total = document.createElement("strong");
    total.textContent = line.available ? formatUsd(line.priceUsdCents * item.quantity) : "Unavailable";
    row.append(image, detail, total);
    lines.append(row);
  }

  subtotal.textContent = formatUsd(calculateCartSubtotal(valid, catalogue));
}

async function loadCheckoutStatus() {
  try {
    const response = await fetch("/api/checkout-status", { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const status = await response.json();
    checkoutButton.disabled = true;
    checkoutButton.textContent = "Secure checkout is not connected";
    checkoutNote.textContent = status.enabled === true
      ? "The payment readiness flags are set, but the server-side checkout and payment verification flow still needs implementation and testing. Payments remain disabled."
      : status.message;
  } catch {
    checkoutButton.disabled = true;
    checkoutNote.textContent = "Checkout status could not be verified. Payment remains disabled.";
  }
}

subscribeToCart((next) => { cart = next; render(); });
loadActiveProducts().then((items) => { catalogue = items; render(); });
loadCheckoutStatus();

mountWhatsAppContact();
