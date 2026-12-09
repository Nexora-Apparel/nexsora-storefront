module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.query?.resource === "checkout-status") {
    const enabled = process.env.PAYSTACK_USD_CHECKOUT_ENABLED === "true" && process.env.NEXSORA_CHECKOUT_READY === "true";
    return res.status(200).json({
      currency: "USD", enabled, status: enabled ? "available" : "preparing",
      message: enabled ? "USD checkout is available." : "Checkout is being prepared while product, delivery, tax, and USD settlement settings are verified."
    });
  }
  return res.status(200).json({
    paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    ga4MeasurementId: process.env.GA4_MEASUREMENT_ID || "",
    currency: "USD",
  });
};
