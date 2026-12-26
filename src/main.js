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
    const applyImage = (id, url, alt, parentSelector) => {
      const image = document.getElementById(id);
      if (!image || !url || !/^https:\/\//i.test(url)) return false;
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
      return true;
    };
    for (const [id, url, alt, parentSelector] of slots) {
      applyImage(id, url, alt, parentSelector);
    }

    // A saved Store Manager hero image always wins. Otherwise, use the first
    // verified, available featured product image instead of the abstract art.
    if (!/^https:\/\//i.test(content.hero_image_url || "")) {
      const productsResponse = await fetch("/api/products", { headers: { Accept: "application/json" } });
      if (productsResponse.ok) {
        const data = await productsResponse.json();
        const featured = (Array.isArray(data.products) ? data.products : []).find(product =>
          product?.active === true && product.featured === true &&
          product.stockStatus === "in-stock" &&
          typeof product.image === "string" && /^https:\/\//i.test(product.image)
        );
        if (featured) applyImage("homepage-hero-photo", featured.image, featured.imageAlt || featured.name, ".hero-art");
      }
    }
  } catch {
    // Keep the built-in art direction if homepage media is unavailable.
  }
}
loadHomepageMedia();


