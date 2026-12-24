"use strict";

/**
 * Supplier submission is separate from customer payment verification.
 * Keep manual fulfilment as the default; both explicit flags are required.
 */
function isCjAutoSubmitEnabled(env = process.env) {
  return env.NEXSORA_ORDER_CREATION_READY === "true" &&
    env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED === "true";
}

module.exports = { isCjAutoSubmitEnabled };
