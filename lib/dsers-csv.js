function csvCell(value) {
  const text = String(value ?? "");
  return '"' + text.replace(/"/g, '""') + '"';
}

function csv(rows) {
  return rows.map(row => row.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function safeAddress(value) {
  return String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

function safePhone(value) {
  return String(value ?? "").replace(/[^0-9+]/g, "").replace(/(?!^)\+/g, "");
}

function parseAddress(value) {
  let address = value;
  if (typeof address === "string") {
    try { address = JSON.parse(address); } catch { return null; }
  }
  if (!address || typeof address !== "object" || Array.isArray(address)) return null;
  const country = safeAddress(address.country || address.countryName);
  const address1 = safeAddress(address.address1 || address.line1 || address.street);
  const address2 = safeAddress(address.address2 || address.line2 || "Not Applicable") || "Not Applicable";
  const province = safeAddress(address.province || address.state || address.region);
  const city = safeAddress(address.city || address.locality);
  const zip = safeAddress(address.postalCode || address.postcode || address.zip);
  const mobile = safePhone(address.phone || address.mobile || address.phoneNumber);
  const name = safeAddress(address.name || address.fullName || [address.firstName, address.lastName].filter(Boolean).join(" "));
  const email = String(address.email || "").trim();
  if (country.length < 3 || !address1 || !province || !city || !zip || !mobile || !/^\+?\d{7,15}$/.test(mobile)) return null;
  return { country, address1, address2, province, city, zip, mobile, name, email };
}

module.exports = { csv, parseAddress };
