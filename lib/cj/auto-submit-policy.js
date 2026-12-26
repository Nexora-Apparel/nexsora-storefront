"use strict";

// Customer checkout/order creation must not implicitly authorize supplier ordering.
// CJ submission is opt-in and remains disabled unless a separate release gate is set.
function isCjAutoSubmitEnabled(env = process.env) {
  return env.NEXSORA_CJ_AUTO_SUBMIT_READY === "true";
}

module.exports = { isCjAutoSubmitEnabled };
