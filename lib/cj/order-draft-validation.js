"use strict";

function destinationCode(address) {
  const code = String(address?.countryCode || address?.country_code || "").trim().toUpperCase();
  if (code === "NG" || String(address?.countryName || address?.country || "").trim().toLowerCase() === "nigeria") return "NG";
  return /^[A-Z]{2}$/.test(code) ? code : "";
}

function isInternationalDestination(address) {
  const code = destinationCode(address);
  return Boolean(code && code !== "NG");
}

function hasFreshInventoryTimestamp(value, now = Date.now(), maxAgeHours = 6) {
  if (!value) return false;
  const timestamp = new Date(value).getTime();
  return Number.isFinite(timestamp) && timestamp <= now && now - timestamp <= maxAgeHours * 3600000;
}

function supportsCurrentFreightQuantity(quantity) {
  return Number(quantity) === 1;
}

module.exports = { destinationCode, isInternationalDestination, hasFreshInventoryTimestamp, supportsCurrentFreightQuantity };
