"use strict";

const SOCIAL_HOSTS = {
  instagram: ["instagram.com"],
  tiktok: ["tiktok.com"],
  facebook: ["facebook.com", "fb.com"],
  youtube: ["youtube.com", "youtu.be"],
  x: ["x.com", "twitter.com"],
  linkedin: ["linkedin.com"],
  pinterest: ["pinterest.com"]
};

function normalizeSocialLinks(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("invalid_social_links");
  const result = {};
  for (const [platform, hosts] of Object.entries(SOCIAL_HOSTS)) {
    const raw = typeof input[platform] === "string" ? input[platform].trim() : "";
    if (!raw) continue;
    if (raw.length > 2048) throw new TypeError("social_link_too_long");
    let url;
    try { url = new URL(raw); } catch { throw new TypeError("invalid_social_url"); }
    const host = url.hostname.toLowerCase().replace(/\.$/, "");
    if (url.protocol !== "https:" || url.username || url.password ||
        (url.port && url.port !== "443") ||
        !hosts.some(domain => host === domain || host.endsWith("." + domain))) {
      throw new TypeError("unsupported_social_url");
    }
    result[platform] = url.toString();
  }
  return result;
}

module.exports = { normalizeSocialLinks };
