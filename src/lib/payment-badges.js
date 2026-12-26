"use strict";

let providersPromise;

async function loadEnabledProviders() {
  if (!providersPromise) {
    providersPromise = fetch("/api/checkout-status", {
      headers: { Accept: "application/json" },
      cache: "no-store"
    }).then(async response => {
      if (!response.ok) throw new Error("payment_status_unavailable");
      const status = await response.json();
      return Array.isArray(status.providers)
        ? status.providers.filter(provider => provider && provider.enabled === true && Array.isArray(provider.currencies))
        : [];
    }).catch(() => []);
  }
  return providersPromise;
}

export async function mountPaymentBadges(container) {
  if (!container) return;
  const providers = await loadEnabledProviders();
  container.replaceChildren();
  if (!providers.length) {
    container.hidden = true;
    return;
  }
  for (const provider of providers) {
    const badge = document.createElement("span");
    badge.className = "payment-badge";
    badge.textContent = provider.label + " · " + provider.currencies.join(" / ");
    container.append(badge);
  }
  container.hidden = false;
}

function mountFooterBadges() {
  const footerCopy = document.querySelector(".footer-payments");
  if (!footerCopy || footerCopy.parentElement.querySelector("[data-payment-badges]")) return;
  const container = document.createElement("div");
  container.className = "payment-badges footer-payment-badges";
  container.dataset.paymentBadges = "";
  container.setAttribute("aria-label", "Available payment methods");
  footerCopy.insertAdjacentElement("afterend", container);
  mountPaymentBadges(container);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", mountFooterBadges, { once: true });
} else {
  mountFooterBadges();
}
