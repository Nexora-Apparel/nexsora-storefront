import { loadActiveProducts, getActiveProducts, formatUsd } from "./data/products.js";
import { addToCart } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const grid = document.querySelector("#featured-product-grid");
const count = document.querySelector("#featured-product-count");
const status = document.querySelector("#featured-product-status");
const showcase = document.querySelector("#hero-product-showcase");
const pills = [...document.querySelectorAll(".product-filter-pill")];
let selectedCategory = "all";
let cart = readCart();

function updateCartCount() {
  document.querySelectorAll(".cart-count").forEach((node) => { node.textContent = String(getCartItemCount(cart)); });
}
updateCartCount();
subscribeToCart((next) => { cart = next; updateCartCount(); });

function productCard(product) {
  const card = document.createElement("article");
  card.className = "featured-product-card";
  const imageLink = document.createElement("a");
  imageLink.className = "featured-product-image-link";
  imageLink.href = "/product/?slug=" + encodeURIComponent(product.slug);
  const image = document.createElement("img");
  image.src = product.image;
  image.alt = product.imageAlt || product.name;
  image.loading = "lazy";
  image.decoding = "async";
  imageLink.append(image);
  const details = document.createElement("div");
  details.className = "featured-product-details";
  const name = document.createElement("a");
  name.className = "featured-product-name";
  name.href = imageLink.href;
  name.textContent = product.name;
  const price = document.createElement("p");
  price.className = "featured-product-price";
  price.textContent = formatUsd(product.priceUsdCents);
  const action = document.createElement("button");
  action.className = "product-add-button";
  action.type = "button";
  if (Array.isArray(product.variants) && product.variants.length) {
    action.textContent = "Choose options";
    action.addEventListener("click", () => { window.location.href = imageLink.href; });
  } else {
    action.textContent = product.stockStatus === "in-stock" ? "Add to bag" : "Unavailable";
    action.disabled = product.stockStatus !== "in-stock";
    action.addEventListener("click", () => {
      cart = writeCart(addToCart(cart, product.id, 1));
      updateCartCount();
      action.textContent = "Added to bag";
      window.setTimeout(() => { action.textContent = "Add to bag"; }, 1200);
    });
  }
  details.append(name, price, action);
  card.append(imageLink, details);
  return card;
}

function render() {
  const products = getActiveProducts().filter((item) => item.featured === true && item.stockStatus !== "out-of-stock");
  const visible = products.filter((item) => selectedCategory === "all" || item.category === selectedCategory);
  grid.replaceChildren(...visible.map(productCard));
  count.textContent = visible.length + (visible.length === 1 ? " product" : " products");
  status.textContent = visible.length ? "" : "No available products in this category right now.";
}

function renderHero(products) {
  if (!showcase || !products.length) return;
  showcase.replaceChildren();
  const label = document.createElement("span");
  label.className = "hero-showcase-label";
  label.textContent = "SHOP EVERYDAY ESSENTIALS";
  showcase.append(label);
  products.slice(0, 3).forEach((product, index) => {
    const link = document.createElement("a");
    link.className = "hero-showcase-item hero-showcase-item-" + (index + 1);
    link.href = "/product/?slug=" + encodeURIComponent(product.slug);
    const image = document.createElement("img");
    image.src = product.image;
    image.alt = product.imageAlt || product.name;
    image.loading = index === 0 ? "eager" : "lazy";
    image.decoding = "async";
    link.append(image);
    const name = document.createElement("span");
    name.textContent = product.name;
    link.append(name);
    showcase.append(link);
  });
}

pills.forEach((pill) => pill.addEventListener("click", () => {
  selectedCategory = pill.dataset.category || "all";
  pills.forEach((item) => {
    const active = item === pill;
    item.classList.toggle("is-active", active);
    item.setAttribute("aria-pressed", String(active));
  });
  render();
}));

loadActiveProducts().then(() => {
  const featured = getActiveProducts().filter((item) => item.featured === true && item.stockStatus !== "out-of-stock");
  renderHero(featured);
  render();
  if (!featured.length) status.textContent = "Products are temporarily unavailable. Please try again shortly.";
});
