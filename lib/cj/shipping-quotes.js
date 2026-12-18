"use strict";

function dayRange(value) {
  const match = String(value || "").match(/^(\d{1,3})\s*[-–]\s*(\d{1,3})$/);
  if (!match) return null;
  const min = Number(match[1]);
  const max = Number(match[2]);
  return min <= max ? { min, max } : null;
}

function quoteCost(row) {
  // CJ Freight Calculation Tip returns the carrier base charge as "postage";
  // optional surcharges are separate fields. Older code only inspected
  // totalPostageFee/wrapPostage/discountFee, so ordinary valid CJ rows with
  // postage alone were silently discarded.
  const numeric = value => {
    if (value === null || value === undefined || value === "") return null;
    const amount = Number(value);
    return Number.isFinite(amount) && amount >= 0 ? amount : null;
  };
  // CJ's documented Freight Calculation Tip response nests the charge
  // fields under cjRespDTO (postage, remoteFee, wrapPostage). Some legacy
  // responses expose the same fields at the row root, so support both.
  const charges = row.cjRespDTO && typeof row.cjRespDTO === "object"
    ? row.cjRespDTO : row;
  const total = numeric(row.totalPostageFee) ?? numeric(charges.totalPostageFee);
  if (total !== null) return Math.round(total * 100);

  const postage = numeric(charges.postage) ?? numeric(row.postage);
  if (postage !== null) {
    const remote = numeric(charges.remoteFee) ?? numeric(row.remoteFee) ?? 0;
    const wrap = numeric(charges.wrapPostage) ?? numeric(row.wrapPostage) ?? 0;
    return Math.round((postage + remote + wrap) * 100);
  }

  // Compatibility fallbacks for older CJ response variants.
  const fallback = numeric(row.discountFee) ?? numeric(charges.discountFee) ??
    numeric(row.wrapPostage) ?? numeric(charges.wrapPostage);
  return fallback === null ? null : Math.round(fallback * 100);
}

function chooseQuotes(rows) {
  const valid = (Array.isArray(rows) ? rows : []).map(row => {
    const days = dayRange(row.arrivalTime || row.option?.arrivalTime);
    const cost = quoteCost(row);
    const name = String(row.logisticsName || row.option?.enName || row.channel?.enName || "").split("").filter(ch => { const code = ch.charCodeAt(0); return code >= 32 && code !== 127; }).join("").trim().slice(0, 200);
    if (!days || cost === null || !name || row.error) return null;
    return { name, cost, min: days.min, max: days.max };
  }).filter(Boolean);
  if (!valid.length) return [];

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

module.exports = { dayRange, quoteCost, chooseQuotes };
