"use strict";

function hasShipmentTrackingNumber(currentTrackingNumber, submittedTrackingNumber) {
  const effective = submittedTrackingNumber === null
    ? currentTrackingNumber
    : submittedTrackingNumber;
  return typeof effective === "string" && effective.trim().length > 0;
}

module.exports = { hasShipmentTrackingNumber };
