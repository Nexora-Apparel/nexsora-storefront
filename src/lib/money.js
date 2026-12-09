export const STORE_CURRENCY = "USD";
export const STORE_LOCALE = "en-US";

export function formatUsd(amountInCents) {
  if (!Number.isSafeInteger(amountInCents) || amountInCents < 0) {
    throw new TypeError("USD amount must be a non-negative integer in cents.");
  }
  return new Intl.NumberFormat(STORE_LOCALE, {
    style: "currency",
    currency: STORE_CURRENCY,
  }).format(amountInCents / 100);
}

export function parseUsdToCents(value) {
  if (typeof value !== "string" || !/^\d+(?:\.\d{1,2})?$/.test(value.trim())) {
    throw new TypeError("Enter a valid USD amount with no more than two decimal places.");
  }
  const [whole, fraction = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new RangeError("USD amount is too large.");
  return cents;
}
