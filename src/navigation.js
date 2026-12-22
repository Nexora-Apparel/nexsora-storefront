const button = document.querySelector(".menu-trigger");
const menu = document.querySelector(".mobile-menu");

const iconPaths = {
  home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  products: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  essentials: '<path d="M3 10h18M5 10V6l7-3 7 3v4M6 10v10m12-10v10M4 20h16"/>',
  lifestyle: '<path d="m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2z"/><path d="m19 14 1 2.5 2 1-2 1L19 21l-1-2.5-2-1 2-1z"/>',
  care: '<path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11z"/>',
  track: '<path d="M3 7h11v11H3zM14 11h4l3 3v4h-7z"/><circle cx="7.5" cy="19" r="1.5"/><circle cx="17.5" cy="19" r="1.5"/>',
  support: '<path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.5-4.5a8.5 8.5 0 1 1 16.5-5z"/><path d="M8.5 9.5c.6 2 2 3.4 4 4"/>'
};

function buildMenu() {
  if (!menu) return;
  const links = [
    ["/", "Home", "home"],
    ["/shop/", "All Products", "products"],
    ["/shop/?category=home", "Home Essentials", "essentials"],
    ["/shop/?category=lifestyle", "Lifestyle Gadgets", "lifestyle"],
    ["/shop/?category=personal-care", "Personal Care", "care"],
    ["/track-order/", "Track Order", "track"],
    ["https://wa.me/message/A5TPV2TKDRZVG1", "WhatsApp Support", "support"]
  ];
  menu.replaceChildren(...links.map(([href, label, icon]) => {
    const link = document.createElement("a");
    link.href = href;
    link.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + iconPaths[icon] + '</svg><span></span>';
    link.querySelector("span").textContent = label;
    if (href.startsWith("https://")) { link.target = "_blank"; link.rel = "noopener noreferrer"; }
    return link;
  }));
}

if (button && menu) {
  buildMenu();
  button.addEventListener("click", () => {
    const isOpen = button.getAttribute("aria-expanded") === "true";
    button.setAttribute("aria-expanded", String(!isOpen));
    button.setAttribute("aria-label", isOpen ? "Open navigation" : "Close navigation");
    menu.hidden = isOpen;
  });
  menu.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      menu.hidden = true;
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-label", "Open navigation");
    });
  });
}
