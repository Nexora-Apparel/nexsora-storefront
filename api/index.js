const { parseRawJsonBody } = require("../lib/raw-json-body");
const routes = {
  "admin/auth/login": require("../lib/handlers/admin/auth/login"),
  "admin/auth/logout": require("../lib/handlers/admin/auth/logout"),
  "admin/auth/session": require("../lib/handlers/admin/auth/session"),
  "admin/auth/setup-status": require("../lib/handlers/admin/auth/setup-status"),
  "admin/auth/setup": require("../lib/handlers/admin/auth/setup"),
  "admin/payments/flutterwave-live-test": require("../lib/handlers/admin/payments/flutterwave-live-verification-checkout"),
  "admin/policies": require("../lib/handlers/admin/policies"),
  "admin/reviews": require("../lib/handlers/admin/reviews"),
  "admin/orders": require("../lib/handlers/admin/orders"),
  "admin/support": require("../lib/handlers/admin/support"),
  "support-messages": require("../lib/handlers/support-messages"),
  "admin/cj/connection": require("../lib/handlers/admin/cj/connection"),
  "admin/cj/catalog": require("../lib/handlers/admin/cj/catalog"),
  "admin/cj/product": require("../lib/handlers/admin/cj/product"),
  "admin/cj/mappings": require("../lib/handlers/admin/cj/mappings"),
  "admin/cj/store-connection": require("../lib/handlers/admin/cj/store-connection"),
  "admin/cj/mappings/approve": require("../lib/handlers/admin/cj/mapping-approval"),
  "admin/cj/inventory/refresh": require("../lib/handlers/admin/cj/inventory-refresh"),
  "admin/cj/shipping-quotes": require("../lib/handlers/admin/cj/shipping-quotes"),
  "admin/cj/shipping-quotes/refresh": require("../lib/handlers/admin/cj/shipping-quotes-refresh"),
  "admin/cj/order-drafts": require("../lib/handlers/admin/cj/order-drafts"),
  "admin/cj/order-submit": require("../lib/handlers/admin/cj/order-submit"),
  "admin/cj/order-freight/refresh": require("../lib/handlers/admin/cj/order-freight-refresh"),
  "admin/dsers/export": require("../lib/handlers/admin/dsers-export"),
  "admin/products": require("../lib/handlers/admin/products/index"),
  "admin/products/image": require("../lib/handlers/admin/products/image"),
  "admin/products/video": require("../lib/handlers/admin/products/video"),
  "admin/products/media-cleanup": require("../lib/handlers/admin/products/media-cleanup"),
  "products": require("../lib/handlers/products"),
  "homepage-content": require("../lib/handlers/homepage"),
  "admin/homepage": require("../lib/handlers/homepage"),
  "reviews": require("../lib/handlers/reviews"),
  "config": require("../lib/handlers/config"),
  "checkout-status": require("../lib/handlers/config"),
  "checkout": require("../lib/handlers/checkout"),
  "order-tracking": require("../lib/handlers/order-tracking"),
  "payment-return": require("../lib/handlers/payment-events"),
  "webhooks/paystack": require("../lib/handlers/payment-events"),
  "webhooks/flutterwave": require("../lib/handlers/payment-events"),
  "email-retries": require("../lib/handlers/email-retries"),
  "internal/payment-expiry-reconciliation": require("../lib/handlers/payment-expiry-reconciliation"),
  "internal/cj-auto-refresh": require("../lib/handlers/cj-auto-refresh"),
  "internal/production-db-identity": require("../lib/handlers/internal/production-db-identity"),
  "policies": require("../lib/handlers/products"),
  "seo-home": require("../lib/handlers/seo"),
  "seo-shop": require("../lib/handlers/seo"),
  "seo-product": require("../lib/handlers/seo"),
  "seo-policies": require("../lib/handlers/seo"),
  "sitemap": require("../lib/handlers/seo"),
  "robots": require("../lib/handlers/seo"),
  "feed.xml": require("../lib/handlers/seo")
};



module.exports = async (req, res) => {
  const raw = req.query?.route;
  let route = Array.isArray(raw) ? raw.join("/") : String(raw || "");
  if (!route) {
    try { route = new URL(req.url, "https://nexsora.invalid").pathname.replace(/^\/api\/?/, ""); }
    catch { route = ""; }
  }
  route = route.replace(/^\/+|\/+$/g, "");
  try { route = decodeURIComponent(route); } catch { return res.status(400).json({ ok: false, error: "invalid_route" }); }

  if (!await parseRawJsonBody(req, res)) return;

  if (route === "admin/homepage") req.query = { ...(req.query || {}), admin: "1" };
  if (route === "policies") req.query = { ...(req.query || {}), resource: "policies" };
  if (route === "checkout-status") req.query = { ...(req.query || {}), resource: "checkout-status" };

  let handler = routes[route];
  const productMatch = route.match(/^admin\/products\/([0-9a-f-]{36})$/i);
  if (!handler && productMatch) {
    req.query = { ...(req.query || {}), id: productMatch[1] };
    handler = require("../lib/handlers/admin/products/[id]");
  }
  if (!handler) return res.status(404).json({ ok: false, error: "route_not_found" });
  return handler(req, res);
};


module.exports.config = { api: { bodyParser: false } };

module.exports.parseRawJsonBody = parseRawJsonBody;
