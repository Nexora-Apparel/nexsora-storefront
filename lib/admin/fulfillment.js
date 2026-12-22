"use strict";

function hasShipmentDetails(carrier, trackingNumber) {
  return typeof carrier === "string" && carrier.trim().length > 0
    && typeof trackingNumber === "string" && trackingNumber.trim().length > 0;
}

module.exports = { hasShipmentDetails };
