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




async function handlePaymentReturn() {
  const params = new URLSearchParams(window.location.search);
  if (params.get("payment") !== "verify") return;
  const reference = params.get("tx_ref") || params.get("reference") || "";
  const transactionId = params.get("transaction_id") || params.get("id") || "";
  const notice = document.createElement("section");
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  notice.style.cssText = "margin:18px auto;padding:18px;max-width:1120px;background:#eeeee8;color:#26332d;font:13px/1.7 sans-serif";
  notice.textContent = "Checking your payment securely with Flutterwave…";
  document.querySelector("main")?.prepend(notice);
  if (!reference) {
    notice.textContent = "The payment reference was missing. No payment has been confirmed. Open your bag to review checkout status.";
    history.replaceState({}, "", "/");
    return;
  }
  try {
    const query = new URLSearchParams({ format: "json", tx_ref: reference });
    if (transactionId) query.set("transaction_id", transactionId);
    const response = await fetch("/api/payment-return?" + query.toString(), {
      headers: { Accept: "application/json" }, cache: "no-store", credentials: "same-origin"
    });
    const result = await response.json();
    if (response.ok && result.ok === true && result.payment === "verified") {
      notice.textContent = "Payment verified. Opening your order status…";
      const order = result.orderNumber ? "?order=" + encodeURIComponent(result.orderNumber) + "&payment=verified" : "";
      window.location.replace("/track-order/" + order);
      return;
    }
    if (response.ok && result.payment === "not_found") {
      notice.textContent = "No completed payment was found. Your bag is unchanged; you can return to checkout and retry or switch payment methods.";
    } else if (response.ok && result.payment === "failed") {
      notice.textContent = "Flutterwave confirmed that this payment did not complete. Your bag is unchanged; you can retry or choose another method.";
    } else {
      notice.textContent = "Payment verification is still inconclusive. No order has been marked paid. Check your order status before starting another payment.";
    }
  } catch {
    notice.textContent = "Payment verification is temporarily unavailable. No order has been marked paid. Check your order status before retrying.";
  }
  history.replaceState({}, "", "/");
}
handlePaymentReturn();
