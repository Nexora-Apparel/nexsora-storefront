const SOCIAL_LABELS = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  youtube: "YouTube",
  x: "X",
  linkedin: "LinkedIn",
  pinterest: "Pinterest"
};

const SOCIAL_MARKS = {
  instagram: '<rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="6" r="1.3" fill="currentColor"/>',
  tiktok: '<path d="M14 3v11.2a4.2 4.2 0 1 1-3.5-4.14v3.2a1.2 1.2 0 1 0 .5.98V3h3zm0 0c.5 2.3 1.8 3.7 4 4v3.1c-1.6-.1-2.9-.7-4-1.7" fill="currentColor"/>',
  facebook: '<path d="M13.5 21v-8h2.8l.4-3h-3.2V8.1c0-.9.3-1.5 1.6-1.5h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3V10H7.3v3h2.8v8z" fill="currentColor"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4" fill="currentColor"/><path d="m10 9 5 3-5 3z" fill="#14261C"/>',
  x: '<path d="M18.9 2H22l-6.8 7.8L23.2 22h-6.3l-4.9-6.4L6.4 22H3.2l7.3-8.4L2.8 2h6.5l4.4 5.8L18.9 2zm-1.1 17.8h1.7L8.3 4.1H6.5z" fill="currentColor"/>',
  linkedin: '<path d="M5.2 8.5A2.1 2.1 0 1 0 5.2 4.3a2.1 2.1 0 0 0 0 4.2zM3.4 10h3.6v11H3.4zm5.8 0h3.4v1.5h.1a3.8 3.8 0 0 1 3.4-1.8c3.6 0 4.3 2.3 4.3 5.2V21h-3.6v-5.4c0-1.3 0-3-1.9-3s-2.2 1.4-2.2 2.9V21H9.2z" fill="currentColor"/>',
  pinterest: '<path d="M12 2a10 10 0 0 0-3.6 19.3c0-.8 0-1.8.2-2.7l1.3-5.4s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.9 0 1.3.7 1.3 1.5 0 .9-.6 2.2-.9 3.5-.3 1 .5 1.8 1.5 1.8 1.8 0 3.1-2.3 3.1-5 0-2.1-1.4-3.7-4-3.7-2.9 0-4.7 2.2-4.7 4.6 0 .8.2 1.4.6 1.9.2.2.2.3.1.6l-.2.8c-.1.3-.3.4-.6.3-1.2-.5-1.8-1.9-1.8-3.5 0-2.6 2.2-5.8 6.7-5.8 3.6 0 6 2.6 6 5.4 0 3.7-2.1 6.5-5.2 6.5-1 0-2-.6-2.3-1.2l-.7 2.8c-.2 1-.8 1.9-1.2 2.6A10 10 0 1 0 12 2z" fill="currentColor"/>'
};

async function loadFooterSocialLinks() {
  const nav = document.querySelector("#footer-socials");
  if (!nav) return;
  try {
    const response = await fetch("/api/homepage-content", {
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error("social_links_unavailable");
    const data = await response.json();
    const links = data?.content?.social_links || {};
    nav.replaceChildren();

    for (const [platform, label] of Object.entries(SOCIAL_LABELS)) {
      const raw = typeof links[platform] === "string" ? links[platform].trim() : "";
      if (!raw) continue;

      let url;
      try { url = new URL(raw); } catch { continue; }
      if (url.protocol !== "https:") continue;

      const link = document.createElement("a");
      link.href = url.toString();
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.setAttribute("aria-label", "Follow NEXSORA on " + label);
      link.title = label;

      const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      icon.setAttribute("viewBox", "0 0 24 24");
      icon.setAttribute("aria-hidden", "true");
      icon.setAttribute("focusable", "false");
      icon.innerHTML = SOCIAL_MARKS[platform];
      link.append(icon);
      nav.append(link);
    }
    nav.hidden = nav.children.length === 0;
  } catch {
    nav.replaceChildren();
    nav.hidden = true;
  }
}

loadFooterSocialLinks();
