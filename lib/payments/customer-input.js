"use strict";

function cleanText(value, field, min, max, required = true) {
  if (value == null || value === "") {
    if (required) throw new TypeError(field + " is required");
    return "";
  }
  if (typeof value !== "string") throw new TypeError(field + " must be text");
  const result = value.trim();
  if (result.length < min || result.length > max || /[\u0000-\u001f\u007f]/.test(result)) {
    throw new TypeError(field + " is invalid");
  }
  return result;
}

function validateCheckoutCustomer(input) {
  const email = cleanText(input?.email, "Email", 5, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TypeError("Email is invalid");
  const name = cleanText(input?.name, "Full name", 2, 120);
  const phone = cleanText(input?.phone, "Phone number", 7, 24);
  if (!/^\+?[0-9() .-]{7,24}$/.test(phone) || phone.replace(/\D/g, "").length < 7) {
    throw new TypeError("Phone number is invalid");
  }

  const address = input?.shippingAddress || {};
  const countryCode = cleanText(address.countryCode, "Country", 2, 2).toUpperCase();
  const countryName = cleanText(address.countryName, "Country name", 2, 80);
  if (!/^[A-Z]{2}$/.test(countryCode)) throw new TypeError("Country must be an ISO alpha-2 code");
  const line1 = cleanText(address.line1, "Address line 1", 4, 180);
  const line2 = cleanText(address.line2, "Address line 2", 0, 180, false);
  const city = cleanText(address.city, "City", 2, 100);
  const region = cleanText(address.region, "State or region", 0, 100, false);
  const postalCode = cleanText(address.postalCode, "Postal code", 0, 24, false);

  return {
    email, name, phone,
    shippingAddress: { line1, line2, city, region, postalCode, countryCode, countryName }
  };
}

module.exports = { validateCheckoutCustomer };
"use strict";

function cleanText(value, field, min, max, required = true) {
  if (value == null || value === "") {
    if (required) throw new TypeError(field + " is required");
    return "";
  }
  if (typeof value !== "string") throw new TypeError(field + " must be text");
  const result = value.trim();
  if (result.length < min || result.length > max || /[\u0000-\u001f\u007f]/.test(result)) {
    throw new TypeError(field + " is invalid");
  }
  return result;
}

function validateCheckoutCustomer(input) {
  const email = cleanText(input?.email, "Email", 5, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new TypeError("Email is invalid");
  const name = cleanText(input?.name, "Full name", 2, 120);
  const phone = cleanText(input?.phone, "Phone number", 7, 24);
  if (!/^\+?[0-9() .-]{7,24}$/.test(phone) || phone.replace(/\D/g, "").length < 7) {
    throw new TypeError("Phone number is invalid");
  }

  const address = input?.shippingAddress || {};
  const countryCode = cleanText(address.countryCode, "Country", 2, 2).toUpperCase();
  const countryName = cleanText(address.countryName, "Country name", 2, 80);
  if (!/^[A-Z]{2}$/.test(countryCode)) throw new TypeError("Country must be an ISO alpha-2 code");
  const line1 = cleanText(address.line1, "Address line 1", 4, 180);
  const line2 = cleanText(address.line2, "Address line 2", 0, 180, false);
  const city = cleanText(address.city, "City", 2, 100);
  const region = cleanText(address.region, "State or region", 0, 100, false);
  const postalCode = cleanText(address.postalCode, "Postal code", 0, 24, false);

  return {
    email, name, phone,
    shippingAddress: { line1, line2, city, region, postalCode, countryCode, countryName }
  };
}

module.exports = { validateCheckoutCustomer };
