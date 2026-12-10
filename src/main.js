import { mountWhatsAppContact } from "./lib/whatsapp.js";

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
      image.src = url;
      image.alt = alt || "";
      image.hidden = false;
      document.querySelector(parentSelector)?.classList.add("has-photo");
    }
  } catch {
    // Keep the built-in art direction if homepage media is unavailable.
  }
}
loadHomepageMedia();
