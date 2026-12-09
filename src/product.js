import { mountWhatsAppContact } from "./lib/whatsapp.js";

import { loadActiveProducts, getProductBySlug, formatUsd } from "./data/products.js";
import { addToCart } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const content = document.querySelector("#product-detail-content");
const unavailable = document.querySelector("#product-unavailable");
const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

let cart = readCart();
const updateCartCount = () => {
  document.querySelectorAll(".cart-count").forEach((node) => {
    node.textContent = String(getCartItemCount(cart));
  });
};
updateCartCount();
subscribeToCart((next) => { cart = next; updateCartCount(); });

loadActiveProducts().then(() => {
const slug = new URLSearchParams(location.search).get("slug");
  const product = slug ? getProductBySlug(slug) : null;
  
  if (!product || product.stockStatus === "out-of-stock") {
    unavailable.hidden = false;
  } else {
    document.title = `${product.name} — NEXSORA`;
    const layout = document.createElement("div");
    layout.className = "product-detail-grid";
  
    const visual = document.createElement("div");
    visual.className = "product-detail-image";
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.imageAlt;
    image.fetchPriority = "high";
    visual.append(image);
  
    const info = document.createElement("div");
    info.className = "product-detail-info";
    const category = document.createElement("p");
    category.className = "eyebrow";
    category.textContent = product.category.replace("-", " ");
    const name = document.createElement("h1");
    name.textContent = product.name;
    const price = document.createElement("p");
    price.className = "product-detail-price";
    price.textContent = formatUsd(product.priceUsdCents);
    const description = document.createElement("p");
    description.className = "product-detail-description";
    description.textContent = product.description;
    const stock = document.createElement("p");
    stock.className = "product-stock";
    stock.textContent = product.stockStatus === "in-stock" ? "In stock" : "Available for preorder";
    const add = document.createElement("button");
    add.className = "primary-link product-detail-add";
    add.type = "button";
    add.textContent = product.stockStatus === "in-stock" ? "Add to bag" : "Pre-order unavailable";
    add.disabled = product.stockStatus !== "in-stock";
    add.addEventListener("click", () => {
      cart = writeCart(addToCart(cart, product.id, 1));
      updateCartCount();
      add.textContent = "Added to bag";
    });
    info.append(category, name, price, description, stock, add);
    layout.append(visual, info);
    content.append(layout);
  }
});

mountWhatsAppContact();
