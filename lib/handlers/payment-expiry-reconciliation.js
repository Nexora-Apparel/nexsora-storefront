"use strict";

const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { verifyFlutterwaveTransactionByReference } = require("../payments/provider-adapters");
const { reconcilePayment } = require("../payments/payment-reconciliation");
const { createPaymentExpiryReconciliationHandler } = require("./payment-expiry-reconciliation-core");

module.exports = createPaymentExpiryReconciliationHandler({
  database,
  setSecurityHeaders,
  rejectMethod,
  createCheckoutRepository,
  verifyFlutterwaveTransactionByReference,
  reconcilePayment
});
