module.exports = (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  res.status(200).json({
    paystackPublicKey: process.env.PAYSTACK_PUBLIC_KEY || "",
    ga4MeasurementId: process.env.GA4_MEASUREMENT_ID || "",
    currency: "USD",
  });
};
