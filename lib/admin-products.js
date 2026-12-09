const { database, setSecurityHeaders, rejectMethod, sameOrigin, currentAdmin } = require("./admin-auth");

const CATEGORIES = new Set(["home", "lifestyle", "personal-care"]);
const STOCK = new Set(["in-stock", "out-of-stock", "preorder"]);
const STATUSES = new Set(["draft", "published", "archived"]);

function text(value, max) {
  return String(value ?? "").trim().slice(0, max);
}
function slugify(value) {
  return text(value, 180).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 160);
}
function moneyToCents(value, optional = false) {
  if (optional && (value === "" || value === null || value === undefined)) return null;
  const raw = String(value ?? "").trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(raw)) return NaN;
  const [whole, fraction = ""] = raw.split(".");
  return Number(whole) * 100 + Number((fraction + "00").slice(0, 2));
}
function validProduct(input) {
  const name = text(input.name, 180);
  const description = text(input.description, 5000);
  const category = text(input.category, 40);
  const price = moneyToCents(input.price);
  const compareAt = moneyToCents(input.compareAt, true);
  const stockStatus = text(input.stockStatus || "out-of-stock", 30);
  const publishStatus = text(input.publishStatus || "draft", 30);
  if (name.length < 2 || description.length < 10 || !CATEGORIES.has(category) ||
      !Number.isInteger(price) || price <= 0 || (compareAt !== null && (!Number.isInteger(compareAt) || compareAt < price)) ||
      !STOCK.has(stockStatus) || !STATUSES.has(publishStatus)) return null;
  const flags = {
    supplier: input.supplierVerified === true,
    shipping: input.shippingVerified === true,
    image: input.imageRightsVerified === true
  };
  if (publishStatus === "published" && !Object.values(flags).every(Boolean)) return null;
  return { name, description, category, price, compareAt, stockStatus, publishStatus, flags,
    slug: slugify(input.slug || name), featured: input.featured === true };
}
async function requireAdmin(req, res, write = false) {
  if (write && !sameOrigin(req)) {
    res.status(403).json({ ok: false, error: "origin_rejected" });
    return null;
  }
  const admin = await currentAdmin(req, database());
  if (!admin) {
    res.status(401).json({ ok: false, error: "authentication_required" });
    return null;
  }
  return admin;
}
async function audit(sql, adminId, action, productId, metadata = {}) {
  await sql`INSERT INTO audit_events (actor_admin_id, action, entity_type, entity_id, metadata)
    VALUES (${adminId}, ${action}, 'product', ${productId}, ${JSON.stringify(metadata)}::jsonb)`;
}
module.exports = { database, setSecurityHeaders, rejectMethod, requireAdmin, validProduct, audit, text };
