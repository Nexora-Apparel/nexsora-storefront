"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { chooseQuotes, MAX_SHIPPING_COST_USD_CENTS } = require("../lib/cj/shipping-quotes");

const quote = (logisticsName, cost, arrivalTime) => ({
  logisticsName, totalPostageFee: cost, arrivalTime
});

test("keeps quotes at or below USD 20 and never promotes an expensive express route", () => {
  const selected = chooseQuotes([
    quote("Budget", 10.29, "3-7"),
    quote("Standard", 18.50, "4-8"),
    quote("Express", 120.00, "1-2")
  ]);
  assert.ok(selected.length > 0);
  assert.ok(selected.every(item => item.cost <= MAX_SHIPPING_COST_USD_CENTS));
  assert.ok(!selected.some(item => item.name === "Express"));
});

test("when every valid route exceeds USD 20, returns only the cheapest explicit exception", () => {
  const selected = chooseQuotes([
    quote("Express", 120.00, "1-2"),
    quote("Economy", 22.17, "15-25"),
    quote("Premium", 80.00, "3-5")
  ]);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].name, "Economy");
  assert.deepEqual(selected[0].roles, ["cheapest", "over_budget_exception"]);
});

test("accepts a quote at exactly USD 20", () => {
  const selected = chooseQuotes([
    quote("At budget", 20.00, "5-8"),
    quote("Over budget", 20.01, "1-2")
  ]);
  assert.equal(selected.length, 1);
  assert.equal(selected[0].name, "At budget");
});
