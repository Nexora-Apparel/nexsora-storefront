const routes = {
  "admin/auth/login": require("../lib/handlers/admin/auth/login"),
  "admin/auth/logout": require("../lib/handlers/admin/auth/logout"),
  "admin/auth/session": require("../lib/handlers/admin/auth/session"),
  "admin/auth/setup-status": require("../lib/handlers/admin/auth/setup-status"),
  "admin/auth/setup": require("../lib/handlers/admin/auth/setup"),
  "admin/policies": require("../lib/handlers/admin/policies"),
  "admin/reviews": require("../lib/handlers/admin/reviews"),
  "admin/orders": require("../lib/handlers/admin/orders"),
  "admin/dsers/export": require("../lib/handlers/admin/dsers-export"),
  "admin/products": require("../lib/handlers/admin/products/index"),
  "admin/products/image": require("../lib/handlers/admin/products/image"),
  "products": require("../lib/handlers/products"),
  "homepage-content": require("../lib/handlers/homepage"),
  "admin/homepage": require("../lib/handlers/homepage"),
  "reviews": require("../lib/handlers/reviews"),
  "config": require("../lib/handlers/config"),
  "checkout-status": require("../lib/handlers/config"),
  "checkout": require("../lib/handlers/checkout"),
  "policies": require("../lib/handlers/products")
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
