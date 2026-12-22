import { loadActiveProducts, getActiveProducts, formatUsd } from "./data/products.js";
import { addToCart } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const grid = document.querySelector("#featured-product-grid");
const count = document.querySelector("#featured-product-count");
const status = document.querySelector("#featured-product-status");
const showcase = document.querySelector("#hero-product-showcase");
const pills = [...document.querySelectorAll(".product-filter-pill")];
let selectedCategory = "all";
renderHero();
let cart = readCart();

function updateCartCount() {
  document.querySelectorAll(".cart-count").forEach((node) => { node.textContent = String(getCartItemCount(cart)); });
}
updateCartCount();
subscribeToCart((next) => { cart = next; updateCartCount(); });

function productCard(product) {
  const card = document.createElement("article");
  card.className = "featured-product-card" + (product.slug === "heatless-satin-hair-curling-rod-set" ? " product-image-top-focus" : "");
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

async function renderHero() {
  if (!showcase) return;
  const image=document.querySelector("#homepage-hero-banner");
  const fallback=document.querySelector("#hero-banner-fallback");
  if(!image||!fallback)return;
  try{
    const response=await fetch("/api/homepage-content",{headers:{Accept:"application/json"},cache:"no-store"});
    if(!response.ok)throw new Error("homepage_media_unavailable");
    const data=await response.json();
    const url=String(data.content?.hero_image_url||"");
    if(!/^https:\/\//i.test(url))return;
    image.alt=data.content?.hero_image_alt||"NEXSORA everyday essentials";
    image.onload=()=>{image.hidden=false;fallback.hidden=true;};
    image.onerror=()=>{image.hidden=true;image.removeAttribute("src");fallback.hidden=false;};
    image.src=url;
  }catch{
    image.hidden=true;
    fallback.hidden=false;
  }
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

  render();
  if (!featured.length) status.textContent = "Products are temporarily unavailable. Please try again shortly.";
});
