"use strict";

// Customer-facing freight preference: keep all displayed options at or below USD 20
// whenever possible. If every valid route exceeds the budget, expose only the
// cheapest route as an explicitly marked exception.
const MAX_SHIPPING_COST_USD_CENTS = 2000;
// A quote above this emergency ceiling is treated as a provider/data anomaly,
// never as a customer-visible "necessary" exception.
const MAX_EXCEPTION_SHIPPING_COST_USD_CENTS = 10000;

function dayRange(value) {
  const match = String(value || "").match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/);
  if (!match) return null;
  const min = Number(match[1]);
  const max = Number(match[2]);
  return min <= max ? { min, max } : null;
}

function quoteCost(row) {
  const numeric = value => {
    if (value === null || value === undefined || value === "") return null;
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  };

  // CJ documents totalPostageFee as the full freight amount. wrapPostage
  // (or discountFee when wrapPostage is absent) is its documented fallback.
  // Do not add postage to wrapPostage: that double-counts the base charge.
  const total = numeric(row.totalPostageFee);
  if (total !== null) return Math.round(total * 100);

  const wrapped = numeric(row.wrapPostage) ?? numeric(row.discountFee);
  if (wrapped !== null) {
    const taxes = numeric(row.taxesFee) ?? 0;
    const clearance = numeric(row.clearanceOperationFee) ?? 0;
    const tariff = numeric(row.tariff) ?? 0;
    return Math.round((wrapped + taxes + clearance + tariff) * 100);
  }

  // Some reduced response shapes expose only the base charge and remote fee.
  const charges = row.cjRespDTO && typeof row.cjRespDTO === "object" ? row.cjRespDTO : row;
  const postage = numeric(row.postage) ?? numeric(charges.postage);
  if (postage === null) return null;
  const remote = numeric(row.remoteFee) ?? numeric(charges.remoteFee) ?? 0;
  return Math.round((postage + remote) * 100);
}

function chooseQuotes(rows) {
  const allValid = (Array.isArray(rows) ? rows : []).map(row => {
    const days = dayRange(row.arrivalTime || row.option?.arrivalTime);
    const cost = quoteCost(row);
    const name = String(row.logisticsName || row.option?.enName || row.channel?.enName || "").split("").filter(ch => { const code = ch.charCodeAt(0); return code >= 32 && code !== 127; }).join("").trim().slice(0, 200);
    if (!days || cost === null || !name || row.error) return null;
    return { name, cost, min: days.min, max: days.max };
  }).filter(Boolean);
  if (!allValid.length) return [];

  const affordable = allValid.filter(item => item.cost <= MAX_SHIPPING_COST_USD_CENTS);
  if (!affordable.length) {
    const fallback = [...allValid]
      .filter(item => item.cost <= MAX_EXCEPTION_SHIPPING_COST_USD_CENTS)
      .sort((a,b) => a.cost-b.cost || a.max-b.max)[0];
    return fallback ? [{ ...fallback, roles: ["cheapest", "over_budget_exception"] }] : [];
  }
  const valid = affordable;

  const cheapest = [...valid].sort((a,b) => a.cost-b.cost || a.max-b.max)[0];
  const fastest = [...valid].sort((a,b) => a.max-b.max || a.min-b.min || a.cost-b.cost)[0];
  const costs = valid.map(x => x.cost);
  const times = valid.map(x => x.max);
  const costRange = Math.max(1, Math.max(...costs)-Math.min(...costs));
  const timeRange = Math.max(1, Math.max(...times)-Math.min(...times));
  const balanced = [...valid].sort((a,b) =>
    ((a.cost-Math.min(...costs))/costRange + (a.max-Math.min(...times))/timeRange) -
    ((b.cost-Math.min(...costs))/costRange + (b.max-Math.min(...times))/timeRange) ||
    a.cost-b.cost
  )[0];

  const selected = new Map();
  for (const [role, item] of [["cheapest",cheapest],["fastest",fastest],["balanced",balanced]]) {
    const key = item.name + "|" + item.cost + "|" + item.min + "|" + item.max;
    if (!selected.has(key)) selected.set(key, { ...item, roles: [] });
    selected.get(key).roles.push(role);
  }
  const values = [...selected.values()];
  const recommended = values.find(x => x.roles.includes("balanced"));
  if (recommended) recommended.roles.push("recommended");
  return values;
}

module.exports = { dayRange, quoteCost, chooseQuotes, MAX_SHIPPING_COST_USD_CENTS, MAX_EXCEPTION_SHIPPING_COST_USD_CENTS };
