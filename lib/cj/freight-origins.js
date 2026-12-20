"use strict";

function positive(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

// Resolve stock by the exact CJ variant. The selected country is preferred
// only when CJ warehouse stock exists there; factory stock remains a distinct
// fallback origin and is never relabelled as warehouse inventory.
function resolveFreightOrigins(inventoryResponse, variantId, preferredCountry) {
  const data = inventoryResponse?.data;
  const variants = Array.isArray(data?.variantInventories) ? data.variantInventories : [];
  const variant = variants.find(item => String(item.vid) === String(variantId));
  if (!variant || !Array.isArray(variant.inventory)) {
    return { ok: false, error: "cj_variant_inventory_unavailable", origins: [] };
  }

  const entries = variant.inventory
    .filter(item => /^[A-Z]{2}$/.test(String(item.countryCode || "").toUpperCase()))
    .map(item => ({
      country: String(item.countryCode).toUpperCase(),
      cjStock: positive(item.cjInventory ?? item.inventory),
      factoryStock: positive(item.factoryInventory)
    }));

  const preferred = String(preferredCountry || "").toUpperCase();
  const origins = [];
  const warehouse = entries.find(item => item.country === preferred && item.cjStock > 0);
  if (warehouse) origins.push({ country: warehouse.country, source: "warehouse", stock: warehouse.cjStock });

  for (const item of entries) {
    if (item.factoryStock > 0 && !origins.some(origin => origin.country === item.country)) {
      origins.push({ country: item.country, source: "factory", stock: item.factoryStock });
    }
  }

  if (!origins.length) return { ok: false, error: "cj_no_warehouse_or_factory_stock", origins: [] };
  return { ok: true, origins, preferredCountry: preferred };
}

function selectCommonFreightOrigin(originLists) {
  if (!Array.isArray(originLists) || !originLists.length || originLists.some(list => !Array.isArray(list) || !list.length)) {
    return null;
  }
  return originLists[0].find(candidate =>
    originLists.every(list => list.some(origin => origin.country === candidate.country))
  ) || null;
}

function selectQuotesByOrigin(rows, destination, origins, chooseQuotes) {
  const candidates = [];
  for (const origin of origins) {
    const matching = (Array.isArray(rows) ? rows : []).filter(row =>
      String(row.destArea?.shortCode || "").toUpperCase() === destination &&
      String(row.srcArea?.shortCode || "").toUpperCase() === origin.country
    );
    const quotes = chooseQuotes(matching);
    if (quotes.length) candidates.push({ origin, quotes });
  }

  // Keep the preferred-origin order only among routes that satisfy the budget.
  // A cheaper affordable factory route must beat an over-budget warehouse route.
  const affordable = candidates.find(candidate =>
    candidate.quotes.some(quote => !quote.roles.includes("over_budget_exception"))
  );
  if (affordable) return affordable;

  // If every origin exceeds $20, expose only the cheapest valid exception.
  // chooseQuotes rejects extreme amounts above its hard safety ceiling.
  const exceptions = candidates.flatMap(candidate =>
    candidate.quotes.map(quote => ({ origin: candidate.origin, quote }))
  ).sort((a, b) => a.quote.cost - b.quote.cost || a.quote.max - b.quote.max);
  if (exceptions.length) {
    const best = exceptions[0];
    return { origin: best.origin, quotes: [best.quote] };
  }
  return { origin: null, quotes: [] };
}

module.exports = { resolveFreightOrigins, selectCommonFreightOrigin, selectQuotesByOrigin };
