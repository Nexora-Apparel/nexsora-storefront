const SOCIAL_LABELS = {
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
  youtube: "YouTube",
  x: "X",
  linkedin: "LinkedIn",
  pinterest: "Pinterest"
};

async function loadFooterSocialLinks() {
  const nav = document.querySelector("#footer-socials");
  if (!nav) return;
  try {
    const response = await fetch("/api/homepage-content", { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) return;
    const data = await response.json();
    const links = data?.content?.social_links || {};
    nav.replaceChildren();
    for (const [platform, label] of Object.entries(SOCIAL_LABELS)) {
      const raw = typeof links[platform] === "string" ? links[platform] : "";
      if (!raw) continue;
      let url;
      try { url = new URL(raw); } catch { continue; }
      if (url.protocol !== "https:") continue;
      const link = document.createElement("a");
      link.href = url.toString();
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = label;
      nav.append(link);
    }
    nav.hidden = nav.children.length === 0;
  } catch {
    // Social links are optional; the footer remains usable if the content API is unavailable.
  }
}

loadFooterSocialLinks();
