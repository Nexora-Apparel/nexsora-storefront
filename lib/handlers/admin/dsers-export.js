const { setSecurityHeaders, rejectMethod, requireAdmin, database } = require("../../admin-products");
const { csv, parseAddress } = require("../../dsers-csv");

const PRODUCT_HEADERS = ["Product ID", "SKU", "Supplier URL", "SKU (Supplier SKU)", "Variant"];
const ORDER_HEADERS = ["Order number", "Date", "Country", "Product id", "SKU", "SKU (Supplier SKU)", "Product count", "Order memo", "Contact person", "Mobile no", "Email", "Address", "Address2", "Province", "City", "Zip"];

function download(res, filename, content) {
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="' + filename + '"');
  res.setHeader("Cache-Control", "private, no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.status(200).send("\uFEFF" + content);
}

module.exports = async (req, res) => {
  setSecurityHeaders(res);
  if (req.method !== "GET") return rejectMethod(res, ["GET"]);
  try {
    const admin = await requireAdmin(req, res, false);
    if (!admin) return;
    const type = String(req.query?.type || "products").toLowerCase();
    const sql = database();

    if (type === "products") {
      const rows = await sql`
        SELECT id, dsers_sku, supplier_reference, variants
        FROM products
        WHERE publish_status <> 'archived'
        ORDER BY created_at, id
      `;
      const output = [PRODUCT_HEADERS];
      for (const product of rows) {
        const supplierUrl = /^https?:\/\//i.test(String(product.supplier_reference || "")) ? product.supplier_reference : "";
        const variants = Array.isArray(product.variants) ? product.variants : [];
        if (variants.length) {
          for (const variant of variants) output.push([product.id, product.dsers_sku, supplierUrl, variant.sku || "", variant.label]);
        } else {
          output.push([product.id, product.dsers_sku, supplierUrl, "", ""]);
        }
      }
      return download(res, "nexsora-dsers-products.csv", csv(output));
    }

    if (type === "orders") {
      const rows = await sql`
        SELECT o.id AS order_id, o.order_number, o.created_at, o.customer_email,
          o.customer_name, o.shipping_address, oi.product_id, p.dsers_sku,
          oi.variant_label_snapshot, oi.variant_sku_snapshot, oi.quantity
        FROM orders o
        JOIN order_items oi ON oi.order_id = o.id
        JOIN products p ON p.id = oi.product_id
        WHERE o.status IN ('paid', 'processing')
          AND o.payment_verified_at IS NOT NULL
        ORDER BY o.created_at, o.order_number, oi.id
      `;
      const output = [ORDER_HEADERS];
      const invalid = [];
      for (const row of rows) {
        const address = parseAddress(row.shipping_address);
        if (address && address.country.toLowerCase() === "nigeria") continue;
        if (!address) {
          invalid.push(row.order_number);
          continue;
        }
        output.push([
          row.order_number,
          new Date(row.created_at).toISOString().slice(0, 10),
          address.country,
          row.product_id,
          row.dsers_sku,
          row.variant_sku_snapshot || "",
          row.quantity,
          row.variant_label_snapshot ? "Variant: " + row.variant_label_snapshot : "",
          address.name || row.customer_name || "",
          address.mobile,
          address.email || row.customer_email,
          address.address1,
          address.address2,
          address.province,
          address.city,
          address.zip
        ]);
      }
      if (invalid.length) {
        return res.status(409).json({
          ok: false,
          error: "orders_missing_required_shipping_fields",
          orderNumbers: [...new Set(invalid)]
        });
      }
      return download(res, "nexsora-dsers-orders.csv", csv(output));
    }

    return res.status(400).json({ ok: false, error: "invalid_export_type" });
  } catch {
    return res.status(503).json({ ok: false, error: "dsers_export_unavailable" });
  }
};
