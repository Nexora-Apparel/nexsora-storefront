import { mountWhatsAppContact } from "./lib/whatsapp.js";

import { getActiveProducts, loadActiveProducts, isCatalogueLoaded, formatUsd } from "./data/products.js";
import { addToCart } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const grid = document.querySelector("#product-grid");
const empty = document.querySelector("#catalogue-empty");
const count = document.querySelector("#catalogue-count");
const filter = document.querySelector("#category-filter");
const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

const menuButton = document.querySelector(".menu-trigger");
const mobileMenu = document.querySelector(".mobile-menu");
menuButton?.addEventListener("click", () => {
  const isOpen = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
  mobileMenu.hidden = isOpen;
});
mobileMenu?.querySelectorAll("a").forEach((link) => {
  link.addEventListener("click", () => {
    mobileMenu.hidden = true;
    menuButton?.setAttribute("aria-expanded", "false");
    menuButton?.setAttribute("aria-label", "Open navigation");
  });
});

let cart = readCart();
const updateCartCount = () => {
  document.querySelectorAll(".cart-count").forEach((node) => {
    node.textContent = String(getCartItemCount(cart));
  });
};
updateCartCount();
subscribeToCart((next) => { cart = next; updateCartCount(); });

const categoryFromUrl = new URLSearchParams(location.search).get("category");
if (categoryFromUrl && [...filter.options].some((option) => option.value === categoryFromUrl)) {
  filter.value = categoryFromUrl;
}

function makeProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const link = document.createElement("a");
  link.className = "product-card-image";
  link.href = `/product/?slug=${encodeURIComponent(product.slug)}`;

  const image = document.createElement("img");
  image.src = product.image;
  image.alt = product.imageAlt;
  image.loading = "lazy";
  image.decoding = "async";
  link.append(image);

  const details = document.createElement("div");
  details.className = "product-card-details";
  const name = document.createElement("a");
  name.className = "product-card-name";
  name.href = link.href;
  name.textContent = product.name;

  const price = document.createElement("p");
  price.className = "product-card-price";
  price.textContent = formatUsd(product.priceUsdCents);
  if (Number.isInteger(product.compareAtUsdCents) && product.compareAtUsdCents > product.priceUsdCents) {
    const comparePrice = document.createElement("del");
    comparePrice.className = "product-card-compare-price";
    comparePrice.textContent = formatUsd(product.compareAtUsdCents);
    comparePrice.setAttribute("aria-label", `Original price ${formatUsd(product.compareAtUsdCents)}`);
    price.append(comparePrice);
  }

  const add = document.createElement("button");
  add.className = "product-add-button";
  add.type = "button";
  if (Array.isArray(product.variants) && product.variants.length) {
    add.textContent = "Choose options";
    add.disabled = false;
    add.addEventListener("click", () => { window.location.href = link.href; });
  } else {
    add.textContent = product.stockStatus === "in-stock" ? "Add to bag" : "Unavailable";
    add.disabled = product.stockStatus !== "in-stock";
    add.addEventListener("click", () => {
      cart = writeCart(addToCart(cart, product.id, 1));
      updateCartCount();
      add.textContent = "Added";
      window.setTimeout(() => { add.textContent = "Add to bag"; }, 1100);
    });
  }

  details.append(name, price, add);
  card.append(link, details);
  return card;
}

function render() {
  const active = getActiveProducts().filter((product) => product.stockStatus !== "out-of-stock");
  const selected = filter.value;
  const visible = active.filter((product) => selected === "all" || product.category === selected);
  grid.replaceChildren(...visible.map(makeProductCard));
  count.textContent = visible.length ? `${visible.length} ${visible.length === 1 ? "product" : "products"}` : "";
  empty.hidden = visible.length > 0;
  grid.hidden = visible.length === 0;

  const eyebrow = empty.querySelector(".eyebrow");
  const heading = empty.querySelector("h2");
  const description = empty.querySelector("p:not(.eyebrow)");
  const followLink = empty.querySelector(".primary-link");
  const categoryName = filter.options[filter.selectedIndex]?.textContent || "this collection";

  if (!isCatalogueLoaded()) {
    eyebrow.textContent = "CATALOGUE CONNECTION";
    heading.textContent = "We’re having a little trouble.";
    description.textContent = "The catalogue is temporarily unavailable. Please refresh the page in a moment.";
    followLink.hidden = true;
  } else if (selected !== "all" && active.length > 0) {
    eyebrow.textContent = "MORE TO COME";
    heading.textContent = `Nothing in ${categoryName.toLowerCase()} just yet.`;
    description.textContent = "There are no available products in this collection at the moment. Browse the full NEXSORA collection instead.";
    followLink.textContent = "View all products";
    followLink.href = "/shop/";
    followLink.hidden = false;
  } else {
    eyebrow.textContent = "THE FIRST EDIT IS IN PROGRESS";
    heading.innerHTML = "Good things take<br><em>a little consideration.</em>";
    description.textContent = "We’re preparing the first NEXSORA collection. Products will appear here once their details, pricing, imagery, and availability have been verified.";
    followLink.textContent = "Follow the launch";
    followLink.href = "/#newsletter";
    followLink.hidden = false;
  }
}

filter.addEventListener("change", () => {
  const url = new URL(location.href);
  if (filter.value === "all") url.searchParams.delete("category");
  else url.searchParams.set("category", filter.value);
  history.replaceState({}, "", url);
  render();
});
loadActiveProducts().then(() => {
  if (!isCatalogueLoaded()) empty.textContent = "The catalogue is temporarily unavailable. Please try again shortly.";
  render();
});

mountWhatsAppContact();
