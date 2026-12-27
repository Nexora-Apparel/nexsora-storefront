"use strict";

const { database, setSecurityHeaders, rejectMethod } = require("../admin-auth");
const { createCheckoutRepository } = require("../payments/checkout-repository");
const { reconcilePayment } = require("../payments/payment-reconciliation");
const { verifyPaystackWebhookHeaders, getPaystackWebhookDiagnostics, verifyFlutterwaveWebhook, verifyFlutterwaveV4Webhook, isValidFlutterwaveTransactionId, isValidFlutterwaveV4ChargeId } = require("../payments/provider-adapters");
const { deliverOrderNotification } = require("../email/order-notifications");
const { submitPaidOrderToCJ } = require("../cj/order-submission");
const { isCjAutoSubmitEnabled } = require("../cj/auto-submit-policy");
const { normalizeFlutterwaveV3Webhook } = require("../payments/flutterwave-webhook-normalizer");
const { verifyPayment } = require("../payments/provider-adapters");
const { createFlutterwaveLiveTestRepository } = require("../payments/flutterwave-live-test-repository");

const dependencies = {
  database,
  setSecurityHeaders,
  rejectMethod,
  createCheckoutRepository,
  reconcilePayment,
  verifyPaystackWebhookHeaders,
  getPaystackWebhookDiagnostics,
  verifyFlutterwaveWebhook,
  verifyFlutterwaveV4Webhook,
  isValidFlutterwaveTransactionId,
  isValidFlutterwaveV4ChargeId,
  deliverOrderNotification,
  submitPaidOrderToCJ,
  isCjAutoSubmitEnabled,
  normalizeFlutterwaveV3Webhook,
  verifyPayment,
  createFlutterwaveLiveTestRepository
};

const { createPaymentEventsHandler } = require("./payment-events-core");
module.exports = createPaymentEventsHandler(dependencies);
