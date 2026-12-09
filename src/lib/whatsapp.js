const WHATSAPP_SHORT_LINK = "https://wa.me/message/A5TPV2TKDRZVG1";

export function mountWhatsAppContact() {
  if (document.querySelector(".whatsapp-float")) return;

  const link = document.createElement("a");
  link.className = "whatsapp-float";
  link.href = WHATSAPP_SHORT_LINK;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", "Message NEXSORA on WhatsApp");
  link.setAttribute("title", "Message NEXSORA on WhatsApp");
  link.innerHTML = `
    <svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path fill="currentColor" d="M16.04 3.2A12.7 12.7 0 0 0 5.1 22.35L3.3 28.8l6.6-1.73A12.7 12.7 0 1 0 16.04 3.2Zm0 23.1c-1.96 0-3.88-.53-5.55-1.54l-.4-.24-3.92 1.03 1.05-3.82-.26-.4a10.35 10.35 0 1 1 9.08 4.97Zm5.68-7.75c-.31-.16-1.84-.91-2.13-1.01-.29-.1-.5-.16-.71.16-.21.31-.82 1.01-1 1.22-.18.21-.37.23-.68.08-.31-.16-1.32-.49-2.51-1.55-.93-.83-1.56-1.85-1.74-2.16-.18-.31-.02-.48.14-.64.14-.14.31-.37.47-.55.16-.18.21-.31.31-.52.1-.21.05-.39-.03-.55-.08-.16-.71-1.71-.97-2.34-.25-.61-.51-.53-.71-.54h-.6c-.21 0-.55.08-.84.39-.29.31-1.1 1.07-1.1 2.62s1.13 3.04 1.29 3.25c.16.21 2.22 3.39 5.38 4.76.75.32 1.33.52 1.79.66.75.24 1.44.2 1.98.12.6-.09 1.84-.75 2.1-1.48.26-.73.26-1.35.18-1.48-.08-.13-.29-.21-.6-.37Z"/>
    </svg>
    <span>Chat with us</span>
  `;
  document.body.append(link);
}
