import { mountWhatsAppContact } from "./lib/whatsapp.js";

const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

async function initializeAnalytics() {
  try {
    const response = await fetch("/api/config", { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const config = await response.json();
    const measurementId = config.ga4MeasurementId;
    if (!/^G-[A-Z0-9]+$/.test(measurementId || "")) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    window.gtag("config", measurementId);

    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(script);
  } catch {
    // Analytics is optional; storefront navigation must remain functional offline.
  }
}

initializeAnalytics();

mountWhatsAppContact();

// Hide the fixed WhatsApp control whenever it would overlap the mobile footer.
const siteFooter = document.querySelector(".site-footer");
const whatsappFloat = document.querySelector(".whatsapp-float");

if (siteFooter && whatsappFloat) {
  const updateWhatsAppFooterOverlap = () => {
    const isMobile = window.matchMedia("(max-width: 760px)").matches;
    const footerRect = siteFooter.getBoundingClientRect();
    const overlapsBottomControlZone =
      isMobile &&
      footerRect.top < window.innerHeight &&
      footerRect.bottom > window.innerHeight - 104;

    document.body.classList.toggle("whatsapp-footer-obstructed", overlapsBottomControlZone);
    whatsappFloat.setAttribute("aria-hidden", String(overlapsBottomControlZone));
    whatsappFloat.tabIndex = overlapsBottomControlZone ? -1 : 0;
  };

  window.addEventListener("scroll", updateWhatsAppFooterOverlap, { passive: true });
  window.addEventListener("resize", updateWhatsAppFooterOverlap);
  window.addEventListener("orientationchange", updateWhatsAppFooterOverlap);
  window.addEventListener("pageshow", updateWhatsAppFooterOverlap);
  updateWhatsAppFooterOverlap();
}


async function loadHomepageMedia() {
  try {
    const response = await fetch("/api/homepage-content", { headers: { Accept: "application/json" } });
    if (!response.ok) return;
    const { content = {} } = await response.json();
    const slots = [
      ["homepage-hero-photo", content.hero_image_url, content.hero_image_alt, ".hero-art"],
      ["collection-home-photo", content.home_collection_image_url, content.home_collection_image_alt, ".home-visual"],
      ["collection-lifestyle-photo", content.lifestyle_collection_image_url, content.lifestyle_collection_image_alt, ".lifestyle-visual"],
      ["collection-care-photo", content.care_collection_image_url, content.care_collection_image_alt, ".care-visual"]
    ];
    for (const [id, url, alt, parentSelector] of slots) {
      const image = document.getElementById(id);
      if (!image || !url || !/^https:\/\//i.test(url)) continue;
      image.alt = alt || "";
      image.onload = () => {
        image.hidden = false;
        document.querySelector(parentSelector)?.classList.add("has-photo");
      };
      image.onerror = () => {
        image.hidden = true;
        image.removeAttribute("src");
        document.querySelector(parentSelector)?.classList.remove("has-photo");
      };
      image.src = url;
    }
  } catch {
    // Keep the built-in art direction if homepage media is unavailable.
  }
}
loadHomepageMedia();


/* The homepage product rail is driven only by owner-published, owner-featured catalogue records. */
async function loadFeaturedProducts() {
  const section = document.querySelector("#featured-products");
  const grid = document.querySelector("#featured-product-grid");
  if (!section || !grid) return;
  try {
    const response = await fetch("/api/products", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error("catalogue_unavailable");
    const data = await response.json();
    const products = Array.isArray(data.products) ? data.products.filter(product => product.featured === true && product.active !== false) : [];
    grid.replaceChildren();
    for (const product of products) {
      if (!product.slug || !product.image) continue;
      const card = document.createElement("a");
      card.className = "featured-product-card";
      card.href = "/product/?slug=" + encodeURIComponent(product.slug);
      const image = document.createElement("img");
      image.src = product.image;
      image.alt = product.imageAlt || product.name || "NEXSORA product";
      image.loading = "lazy";
      image.onerror = () => card.remove();
      const details = document.createElement("div");
      details.className = "featured-product-details";
      const name = document.createElement("h3");
      name.textContent = product.name || "";
      const price = document.createElement("p");
      const amount = Number(product.priceUsdCents);
      price.textContent = Number.isFinite(amount) ? new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount / 100) : "";
      details.append(name, price);
      card.append(image, details);
      grid.append(card);
    }
    section.hidden = grid.children.length === 0;
  } catch {
    section.hidden = true;
  }
}
loadFeaturedProducts();
