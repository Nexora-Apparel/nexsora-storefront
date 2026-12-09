module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  const enabled =
    process.env.PAYSTACK_USD_CHECKOUT_ENABLED === "true" &&
    process.env.NEXSORA_CHECKOUT_READY === "true";

  res.status(200).json({
    currency: "USD",
    enabled,
    status: enabled ? "available" : "preparing",
    message: enabled
      ? "USD checkout is available."
      : "Checkout is being prepared while product, delivery, tax, and USD settlement settings are verified.",
  });
};
