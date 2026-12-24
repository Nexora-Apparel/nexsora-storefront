"use strict";

const { setSecurityHeaders, rejectMethod, requireAdmin } = require("../../../admin-products");
const { createFlutterwaveTestReplayHandler } = require("./flutterwave-test-replay-core");

module.exports = createFlutterwaveTestReplayHandler({
  setSecurityHeaders,
  rejectMethod,
  requireAdmin
});
