"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin, text, database } = require("../../../admin-products");
const { submitPaidOrderToCJ } = require("../../../cj/order-submission");
const { createCjManualSubmitHandler } = require("./order-submit-core");

module.exports = createCjManualSubmitHandler({
  setSecurityHeaders,
  rejectMethod,
  requireAdmin,
  text,
  database,
  submitPaidOrderToCJ
});
