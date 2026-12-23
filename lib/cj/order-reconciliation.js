"use strict";

const { cjOrderRequest } = require("./client");

const ORDER_STATUS = new Set([
  "CREATED", "IN_CART", "UNPAID", "PENDING", "PROCESSING",
  "UNSHIPPED", "SHIPPED", "DELIVERED", "CANCELLED", "CLOSED", "TRASH"
]);

function safeIdentifier(value, max = 120) {
  return String(value || "").replace(/[\r\n\t]/g, "").slice(0, max);
}

function normalizeCJOrder(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    return { found: false, state: "indeterminate", reason: "cj_detail_response_invalid" };
  }
  const status = String(data.orderStatus || "").trim().toUpperCase();
  if (!ORDER_STATUS.has(status)) {
    return { found: true, state: "indeterminate", reason: "cj_order_status_unrecognized" };
  }
  return {
    found: true,
    state: status === "CREATED" ? "created_not_in_cart"
      : status === "IN_CART" ? "in_cart_not_confirmed"
      : status === "UNPAID" ? "awaiting_manual_payment"
      : ["PENDING", "PROCESSING", "UNSHIPPED"].includes(status) ? "paid_processing"
      : status === "SHIPPED" ? "shipped"
      : status === "DELIVERED" ? "delivered"
      : ["CANCELLED", "CLOSED", "TRASH"].includes(status) ? "closed_or_cancelled"
      : "indeterminate",
    orderStatus: status,
    orderId: safeIdentifier(data.orderId),
    orderNum: safeIdentifier(data.orderNum),
    cjOrderId: safeIdentifier(data.cjOrderId),
    cjOrderCode: safeIdentifier(data.cjOrderCode),
    shipmentOrderId: safeIdentifier(data.shipmentOrderId),
    payId: safeIdentifier(data.payId),
    trackNumber: safeIdentifier(data.trackNumber, 80)
  };
}

async function inspectCJOrder({ draft, request = cjOrderRequest } = {}) {
  if (!draft || !draft.order_number || typeof request !== "function") {
    throw new Error("cj_reconciliation_dependencies_missing");
  }
  const lookupId = safeIdentifier(draft.cj_order_id || draft.order_number, 200);
  if (!lookupId) throw new Error("cj_reconciliation_identifier_missing");
  try {
    const result = await request(
      "/shopping/order/getOrderDetail?orderId=" + encodeURIComponent(lookupId),
      { method: "GET" }
    );
    const data = result?.data;
    if (!data || typeof data !== "object") {
      return { found: false, state: "indeterminate", reason: "cj_detail_missing_data" };
    }
    const normalized = normalizeCJOrder(data);
    const returnedOrderNum = String(data.orderNum || "").trim();
    if (!returnedOrderNum) {
      return { found: true, state: "identity_unverified", reason: "cj_order_number_missing" };
    }
    if (returnedOrderNum !== String(draft.order_number)) {
      return { found: true, state: "identity_mismatch", reason: "cj_order_number_mismatch" };
    }
    return { ...normalized, lookupBy: draft.cj_order_id ? "cj_order_id" : "nexsora_order_number" };
  } catch (error) {
    if (Number(error?.cjCode) === 1603100) {
      return {
        found: false,
        state: "not_found_or_not_owned",
        reason: "cj_order_detail_not_found_or_not_owned",
        lookupBy: draft.cj_order_id ? "cj_order_id" : "nexsora_order_number"
      };
    }
    return {
      found: false,
      state: "indeterminate",
      reason: "cj_lookup_unavailable",
      providerCode: Number.isFinite(error?.cjCode) ? error.cjCode : undefined,
      requestId: safeIdentifier(error?.cjRequestId, 48)
    };
  }
}

module.exports = { inspectCJOrder, normalizeCJOrder };
