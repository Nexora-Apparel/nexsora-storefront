const routes = {
  "admin/auth/login": require("../lib/handlers/admin/auth/login"),
  "admin/auth/logout": require("../lib/handlers/admin/auth/logout"),
  "admin/auth/session": require("../lib/handlers/admin/auth/session"),
  "admin/auth/setup-status": require("../lib/handlers/admin/auth/setup-status"),
  "admin/auth/setup": require("../lib/handlers/admin/auth/setup"),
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
  "internal/cj-auto-refresh": require("../lib/handlers/cj-auto-refresh"),
  "internal/production-db-identity": require("../lib/handlers/internal/production-db-identity"),
  "policies": require("../lib/handlers/products")
};

async function parseRawJsonBody(req, res) {
  if (!["POST", "PUT", "PATCH"].includes(req.method)) return true;
  const contentType = String(req.headers?.["content-type"] || "").toLowerCase().split(";")[0].trim();
  if (contentType !== "application/json") {
    res.status(415).json({ ok: false, error: "json_content_type_required" });
    return false;
  }
  if (Buffer.isBuffer(req.rawBody)) {
    if (req.rawBody.length > 5 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: "request_too_large" });
      return false;
    }
    try { req.body = req.rawBody.length ? JSON.parse(req.rawBody.toString("utf8")) : {}; }
    catch { res.status(400).json({ ok: false, error: "invalid_json" }); return false; }
    return true;
  }

  // Some serverless runtimes expose a pre-populated body even with bodyParser disabled.
  // Preserve byte/string bodies directly; otherwise read the untouched request stream
  // before falling back to serialization of an already-parsed object.
  if (Buffer.isBuffer(req.body) || typeof req.body === "string") {
    req.rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body, "utf8");
    if (req.rawBody.length > 5 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: "request_too_large" });
      return false;
    }
  }

  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > 5 * 1024 * 1024) {
      res.status(413).json({ ok: false, error: "request_too_large" });
      return false;
    }
    chunks.push(buffer);
  }
  if (!Buffer.isBuffer(req.rawBody)) {
    req.rawBody = Buffer.concat(chunks);
    if (req.rawBody.length === 0 && req.body && typeof req.body === "object") {
      req.rawBody = Buffer.from(JSON.stringify(req.body), "utf8");
    }
  }
  try { req.body = req.rawBody.length ? JSON.parse(req.rawBody.toString("utf8")) : {}; }
  catch { res.status(400).json({ ok: false, error: "invalid_json" }); return false; }
  return true;
}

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
