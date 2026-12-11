"use strict";

function parseIsoDate(value, field) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("invalid_" + field);
  }
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("invalid_" + field);
  }
  return date;
}

function parseOrderReportQuery(query = {}) {
  const rawPage = query.page == null || query.page === "" ? "1" : String(query.page);
  const rawPageSize = query.pageSize == null || query.pageSize === "" ? "25" : String(query.pageSize);
  if (!/^\d+$/.test(rawPage) || !/^\d+$/.test(rawPageSize)) {
    throw new Error("invalid_pagination");
  }
  const page = Number(rawPage);
  const pageSize = Number(rawPageSize);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
      !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new Error("invalid_pagination");
  }

  const rawAttention = query.attentionOnly == null || query.attentionOnly === "" ? "false" : String(query.attentionOnly);
  if (!["true", "false"].includes(rawAttention)) throw new Error("invalid_attention_filter");
  const from = parseIsoDate(query.dateFrom, "date_from");
  const to = parseIsoDate(query.dateTo, "date_to");
  if (from && to && from > to) throw new Error("invalid_date_range");

  return {
    page,
    pageSize,
    attentionOnly: rawAttention === "true",
    offset: (page - 1) * pageSize,
    dateFrom: from ? from.toISOString() : null,
    dateToExclusive: to ? new Date(to.getTime() + 86400000).toISOString() : null
  };
}

module.exports = { parseOrderReportQuery };
"use strict";

function parseIsoDate(value, field) {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error("invalid_" + field);
  }
  const date = new Date(value + "T00:00:00.000Z");
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error("invalid_" + field);
  }
  return date;
}

function parseOrderReportQuery(query = {}) {
  const rawPage = query.page == null || query.page === "" ? "1" : String(query.page);
  const rawPageSize = query.pageSize == null || query.pageSize === "" ? "25" : String(query.pageSize);
  if (!/^\d+$/.test(rawPage) || !/^\d+$/.test(rawPageSize)) {
    throw new Error("invalid_pagination");
  }
  const page = Number(rawPage);
  const pageSize = Number(rawPageSize);
  if (!Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
      !Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new Error("invalid_pagination");
  }

  const rawAttention = query.attentionOnly == null || query.attentionOnly === "" ? "false" : String(query.attentionOnly);
  if (!["true", "false"].includes(rawAttention)) throw new Error("invalid_attention_filter");
  const from = parseIsoDate(query.dateFrom, "date_from");
  const to = parseIsoDate(query.dateTo, "date_to");
  if (from && to && from > to) throw new Error("invalid_date_range");

  return {
    page,
    pageSize,
    attentionOnly: rawAttention === "true",
    offset: (page - 1) * pageSize,
    dateFrom: from ? from.toISOString() : null,
    dateToExclusive: to ? new Date(to.getTime() + 86400000).toISOString() : null
  };
}

module.exports = { parseOrderReportQuery };
