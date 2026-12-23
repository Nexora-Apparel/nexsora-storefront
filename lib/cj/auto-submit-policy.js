"use strict";

/**
 * Supplier submission is a separate operational decision from accepting and
 * verifying customer payments. Keep NEXSORA manual fulfilment as the default.
 */
function isCjAutoSubmitEnabled(env = process.env) {
  return env.NEXSORA_ORDER_CREATION_READY === "true" &&
    env.NEXSORA_CJ_AUTO_SUBMIT_ENABLED === "true";
}

module.exports = { isCjAutoSubmitEnabled };
