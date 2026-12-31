import { mountWhatsAppContact } from "./lib/whatsapp.js";

import { loadActiveProducts, isCatalogueLoaded, formatUsd } from "./data/products.js";
import { calculateCartSubtotal, updateCartQuantity, getCartLinePrice } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const lines = document.querySelector("#cart-lines");
const empty = document.querySelector("#cart-empty");
const summary = document.querySelector("#cart-summary");
const subtotal = document.querySelector("#cart-subtotal");
const checkoutButton = document.querySelector("#checkout-button");
const checkoutNote = document.querySelector("#checkout-note");
const year = document.querySelector("#year");
if (year) year.textContent = String(new Date().getFullYear());

let cart = readCart();
let catalogue = [];
const updateHeader = () => document.querySelectorAll(".cart-count").forEach((node) => {
  node.textContent = String(getCartItemCount(cart));
});

function render() {
  updateHeader();
  if (!isCatalogueLoaded()) {
    lines.textContent = "Your saved bag is waiting for the catalogue to reconnect. Refresh this page shortly.";
    empty.hidden = true;
    summary.hidden = true;
    return;
  }
  const byId = new Map(catalogue.map((product) => [product.id, product]));
  const valid = cart.filter((item) => Boolean(getCartLinePrice(item, catalogue)));
  if (valid.length !== cart.length) cart = writeCart(valid);
  lines.replaceChildren();
  empty.hidden = valid.length > 0;
  summary.hidden = valid.length === 0;

  for (const item of valid) {
    const line = getCartLinePrice(item, catalogue);
    const product = line.product;
    const row = document.createElement("article");
    row.className = "cart-line";
    const image = document.createElement("img");
    image.src = line.variant?.imageUrl || product.image;
    image.alt = line.variant?.imageUrl ? (line.variant.label + " — " + product.name) : product.imageAlt;
    const detail = document.createElement("div");
    detail.className = "cart-line-detail";
    const name = document.createElement("h2");
    name.textContent = product.name;
    const price = document.createElement("p");
    price.textContent = formatUsd(line.priceUsdCents);
    if (line.variant) {
      const variant = document.createElement("small");
      variant.className = "cart-variant-label";
      variant.textContent = "Option: " + line.variant.label;
      detail.append(name, variant, price);
    } else {
      detail.append(name, price);
    }
    if (!line.available) {
      const unavailable = document.createElement("small");
      unavailable.className = "cart-unavailable";
      unavailable.textContent = "Currently unavailable — this item is excluded from the subtotal.";
      detail.append(unavailable);
    }
    const quantity = document.createElement("label");
    quantity.textContent = "Quantity ";
    const select = document.createElement("select");
    select.setAttribute("aria-label", `Quantity for ${product.name}`);
    for (let n = 1; n <= 10; n++) {
      const option = document.createElement("option");
      option.value = String(n);
      option.textContent = String(n);
      option.selected = n === item.quantity;
      select.append(option);
    }
    select.addEventListener("change", () => {
      cart = writeCart(updateCartQuantity(cart, item.productId, Number(select.value), item.variantId));
      render();
    });
    quantity.append(select);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "cart-remove";
    remove.textContent = "Remove";
    remove.addEventListener("click", () => {
      cart = writeCart(updateCartQuantity(cart, item.productId, 0, item.variantId));
      render();
    });
    detail.append(quantity, remove);
    const total = document.createElement("strong");
    total.textContent = line.available ? formatUsd(line.priceUsdCents * item.quantity) : "Unavailable";
    row.append(image, detail, total);
    lines.append(row);
  }

  subtotal.textContent = formatUsd(calculateCartSubtotal(valid, catalogue));
}

const paymentDialog = document.querySelector("#payment-method-dialog");
const paymentCountry = document.querySelector("#payment-country");
const countryCodes = "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(" ");
const countryNames = new Intl.DisplayNames(["en"], { type: "region" });
paymentCountry.replaceChildren(...countryCodes.map((code) => new Option(countryNames.of(code) || code, code, false, code === "NG")));
const providerOptions = document.querySelector("#payment-provider-options");
const paymentCurrency = document.querySelector("#payment-currency");
const finalAmount = document.querySelector("#payment-final-amount");
const paymentStatus = document.querySelector("#payment-dialog-status");
const paymentContinue = document.querySelector("#payment-continue");
const customerFields = {
  name: document.querySelector("#customer-name"),
  email: document.querySelector("#customer-email"),
  phone: document.querySelector("#customer-phone"),
  line1: document.querySelector("#customer-address-line1"),
  line2: document.querySelector("#customer-address-line2"),
  city: document.querySelector("#customer-city"),
  region: document.querySelector("#customer-region"),
  postalCode: document.querySelector("#customer-postal-code")
};
let checkoutStatus = null;
let selectedProvider = null;
let selectedPaymentMethod = null;
let checkoutIdempotencyKey = globalThis.crypto.randomUUID();
let checkoutRedirecting = false;

function currentCountryCode() {
  return paymentCountry.value === "OTHER" ? "" : paymentCountry.value;
}

function renderPaymentChoices() {
  providerOptions.replaceChildren();
  const providers = checkoutStatus?.providers || [];
  const paystack = providers.find((provider) => provider.id === "paystack");
  const flutterwave = providers.find((provider) => provider.id === "flutterwave");
  const methods = [
    {
      id: "paystack", provider: "paystack", currency: "NGN",
      label: "Paystack",
      detail: "NGN — Cards, Bank Transfer, USSD",
      enabled: paystack?.enabled === true && paystack.currencies.includes("NGN"),
      recommendation: currentCountryCode() === "NG" ? "Recommended for Nigeria" : ""
    },
    {
      id: "paypal", provider: "flutterwave", currency: "USD",
      label: "PayPal",
      detail: "USD — Instant PayPal Checkout via Flutterwave",
      enabled: checkoutStatus?.paypalEnabled === true &&
        flutterwave?.enabled === true && flutterwave.currencies.includes("USD"),
      recommendation: ""
    },
    {
      id: "flutterwave", provider: "flutterwave", currency: "USD",
      label: "Flutterwave",
      detail: "USD — International Cards & Google Pay",
      enabled: flutterwave?.enabled === true && flutterwave.currencies.includes("USD"),
      recommendation: currentCountryCode() === "NG" ? "" : "Recommended internationally"
    }
  ];

  for (const method of methods) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "payment-provider-option";
    button.disabled = !method.enabled;
    button.setAttribute("aria-pressed", String(selectedPaymentMethod === method.id));
    const title = document.createElement("strong");
    title.textContent = method.label;
    const detail = document.createElement("span");
    detail.textContent = method.enabled ? method.detail : method.detail + " · Not available yet";
    button.append(title, detail);
    if (method.recommendation) {
      const tag = document.createElement("small");
      tag.textContent = method.recommendation;
      button.append(tag);
    }
    button.addEventListener("click", () => {
      if (selectedPaymentMethod !== method.id) checkoutIdempotencyKey = globalThis.crypto.randomUUID();
      selectedPaymentMethod = method.id;
      selectedProvider = method.provider;
      renderPaymentChoices();
      renderPaymentCurrencies();
    });
    providerOptions.append(button);
  }

  const enabled = methods.filter((method) => method.enabled);
  if (!enabled.length) {
    selectedProvider = null;
    selectedPaymentMethod = null;
    paymentCurrency.disabled = true;
    paymentCurrency.replaceChildren(new Option("No available currency", ""));
    paymentContinue.disabled = true;
    const note = document.createElement("p");
    note.className = "payment-unavailable";
    note.textContent = "No payment method is currently available. No order or payment can be submitted.";
    providerOptions.append(note);
    return;
  }

  if (!enabled.some((method) => method.id === selectedPaymentMethod)) {
    const preferred = currentCountryCode() === "NG" ? "paystack" : "flutterwave";
    const choice = enabled.find((method) => method.id === preferred) || enabled[0];
    if (selectedPaymentMethod !== choice.id) checkoutIdempotencyKey = globalThis.crypto.randomUUID();
    selectedPaymentMethod = choice.id;
    selectedProvider = choice.provider;
  }
  paymentContinue.disabled = checkoutStatus?.canSubmitOrder !== true || !selectedPaymentMethod;
  paymentContinue.textContent = checkoutStatus?.canSubmitOrder === true
    ? "Continue to secure payment"
    : "Checkout coming soon";
  renderPaymentCurrencies();
}

function renderPaymentCurrencies() {
  const methods = {
    paystack: { provider: "paystack", currency: "NGN" },
    paypal: { provider: "flutterwave", currency: "USD" },
    flutterwave: { provider: "flutterwave", currency: "USD" }
  };
  const method = methods[selectedPaymentMethod];
  const provider = (checkoutStatus?.providers || []).find((item) =>
    item.id === method?.provider && item.enabled === true && item.currencies.includes(method.currency)
  );
  paymentCurrency.replaceChildren();
  if (!provider) {
    paymentCurrency.disabled = true;
    paymentCurrency.append(new Option("Select an available payment method", ""));
    paymentContinue.disabled = true;
    return;
  }
  selectedProvider = method.provider;
  paymentCurrency.append(new Option(method.currency, method.currency, true, true));
  paymentCurrency.value = method.currency;
  paymentCurrency.disabled = true;
  updateFinalAmount();
}

function formatNgnMinor(amountMinor) {
  const hasKobo = amountMinor % 100 !== 0;
  return new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", minimumFractionDigits: hasKobo ? 2 : 0, maximumFractionDigits: 2 }).format(amountMinor / 100);
}
function convertMinorWithRate(amountMinor, rate) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0 || typeof rate !== "string" || !/^\d{1,8}(?:\.\d{1,10})?$/.test(rate)) return null;
  const [whole, fraction = ""] = rate.split(".");
  const scale = 10n ** BigInt(fraction.length);
  const numerator = BigInt(whole + fraction) * BigInt(amountMinor);
  const rounded = (numerator + scale / 2n) / scale;
  return rounded <= 2147483647n ? Number(rounded) : null;
}

function updateFinalAmount() {
  const currency = paymentCurrency.value;
  if (currency === "USD") {
    finalAmount.textContent = "Current bag subtotal: " + formatUsd(calculateCartSubtotal(cart, catalogue)) + ". Final payable amount, delivery and taxes will be recalculated by the server.";
  } else if (currency === "NGN") {
    const amountMinor = checkoutStatus?.fxRate
      ? convertMinorWithRate(calculateCartSubtotal(cart, catalogue), checkoutStatus.fxRate)
      : null;
    if (amountMinor === null) {
      finalAmount.textContent = "The NGN total is temporarily unavailable. Refresh the payment options before continuing.";
      paymentContinue.disabled = true;
      return;
    }
    finalAmount.textContent = "Paystack total (current daily FX quote): " + formatNgnMinor(amountMinor) + ". Delivery and checkout tax are currently ₦0.";
    paymentContinue.disabled = checkoutStatus?.canSubmitOrder !== true;
  } else {
    finalAmount.textContent = "Final amount will be confirmed before payment.";
  }
}

let checkoutStatusRequestSequence = 0;

async function refreshCheckoutStatus() {
  const requestSequence = ++checkoutStatusRequestSequence;
  const url = "/api/checkout-status?country=" + encodeURIComponent(currentCountryCode());
  let lastError = null;

  // Transient edge/network failures should not force customers to refresh.
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        cache: "no-store",
        signal: controller.signal
      });
      if (!response.ok) throw new Error("Checkout status request failed (" + response.status + ")");
      const status = await response.json();
      if (!status || !Array.isArray(status.providers) || typeof status.canSubmitOrder !== "boolean") {
        throw new Error("Checkout status response was incomplete");
      }
      if (requestSequence !== checkoutStatusRequestSequence) return;
      checkoutStatus = status;
      renderPaymentChoices();
      paymentStatus.textContent = checkoutStatus.canSubmitOrder === true
        ? "Your details will be validated and the final total confirmed before secure payment."
        : "Checkout is not ready to accept orders yet. Your details can be prepared, but no order or payment will be submitted.";
      checkoutNote.textContent = checkoutStatus.canSubmitOrder === true
        ? "Your selected payment method is available. The final total is recalculated securely before payment."
        : checkoutStatus.enabled === true
          ? "Payment providers are configured, but order submission is not enabled."
          : checkoutStatus.message;
      if (new URLSearchParams(location.search).get("payment") === "cancelled") {
        checkoutNote.textContent = "Payment cancelled. Your bag is unchanged; choose a payment method to retry.";
      }
      return;
    } catch (error) {
      lastError = error;
      if (requestSequence !== checkoutStatusRequestSequence) return;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 300 + attempt * 450));
      }
    } finally {
      clearTimeout(timeout);
    }
  }

  if (requestSequence !== checkoutStatusRequestSequence) return;
  checkoutStatus = null;
  providerOptions.textContent = "Payment availability could not be verified. No provider can be selected.";
  paymentCurrency.disabled = true;
  paymentContinue.disabled = true;
  checkoutNote.textContent = "Checkout status could not be verified after automatic retries. Payment remains disabled.";
}

window.addEventListener("pageshow", (event) => {
  if (new URLSearchParams(location.search).get("payment") === "cancelled") {
    checkoutNote.textContent = "Payment cancelled. Your bag is unchanged; choose a payment method to retry.";
  }
  if (!checkoutRedirecting && !event.persisted) return;
  checkoutRedirecting = false;
  paymentContinue.disabled = checkoutStatus?.canSubmitOrder !== true || !selectedPaymentMethod;
  paymentContinue.textContent = checkoutStatus?.canSubmitOrder === true
    ? "Continue to secure payment" : "Checkout coming soon";
  paymentStatus.textContent = "Checkout was closed or cancelled. Your bag is unchanged. You can retry or switch payment methods.";
  if (new URLSearchParams(location.search).get("payment") === "cancelled") {
    checkoutNote.textContent = "Payment cancelled. Your bag is unchanged; choose a payment method to retry.";
  }
});

checkoutButton.addEventListener("click", async () => {
  if (typeof paymentDialog.showModal === "function") {
    paymentDialog.showModal();
    await refreshCheckoutStatus();
  }
});
paymentCountry.addEventListener("change", refreshCheckoutStatus);
paymentCurrency.addEventListener("change", updateFinalAmount);
paymentContinue.addEventListener("click", async () => {
  if (!checkoutStatus?.canSubmitOrder || !selectedProvider || !selectedPaymentMethod || !paymentCurrency.value) {
    paymentStatus.textContent = "Checkout is not enabled yet. No order or payment has been created.";
    return;
  }
  const customer = {
    name: customerFields.name.value.trim(),
    email: customerFields.email.value.trim(),
    phone: customerFields.phone.value.trim(),
    shippingAddress: {
      countryCode: currentCountryCode(),
      countryName: paymentCountry.selectedOptions[0]?.textContent || "",
      line1: customerFields.line1.value.trim(),
      line2: customerFields.line2.value.trim(),
      city: customerFields.city.value.trim(),
      region: customerFields.region.value.trim(),
      postalCode: customerFields.postalCode.value.trim()
    }
  };
  if (!Object.values(customerFields).every((field) => field.reportValidity())) return;
  const items = cart.map(({ productId, variantId, quantity }) => ({ productId, variantId, quantity }));
  if (!items.length) {
    paymentStatus.textContent = "Your shopping bag is empty.";
    return;
  }
  paymentContinue.disabled = true;
  paymentStatus.textContent = "Validating your order and preparing secure checkout…";
  try {
    const response = await fetch("/api/checkout", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      credentials: "same-origin",
      body: JSON.stringify({
        customer,
        items,
        provider: selectedProvider,
        paymentMethod: selectedPaymentMethod,
        currency: paymentCurrency.value,
        idempotencyKey: checkoutIdempotencyKey
      })
    });
    const result = await response.json();
    if (!response.ok || result.ok !== true || typeof result.checkoutUrl !== "string" ||
        !/^https:\/\//i.test(result.checkoutUrl)) {
      const failure = new Error(result.error || "checkout_request_failed");
      failure.reason = result.reason || null;
      throw failure;
    }
    if(selectedPaymentMethod==="paystack" && paymentCurrency.value==="NGN" && Number.isSafeInteger(result.amountMinor)){
      const exactTotal=formatNgnMinor(result.amountMinor);
      finalAmount.textContent="Exact Paystack amount: "+exactTotal+". This is the server-calculated total.";
      if(!globalThis.confirm("Paystack will charge exactly "+exactTotal+". Continue to Paystack Test Mode?")){
        paymentContinue.disabled=false;
        paymentStatus.textContent="Payment was not opened. Your bag is unchanged.";
        return;
      }
    }
    checkoutRedirecting = true;
    globalThis.location.assign(result.checkoutUrl);
  } catch (error) {
    const providerMessages = {
      authentication_rejected: "Flutterwave rejected the configured live credentials. No payment was taken.",
      merchant_configuration_rejected: "Flutterwave has not enabled this merchant account for the selected currency. No payment was taken.",
      amount_or_currency_rejected: "Flutterwave rejected the amount or currency. No payment was taken.",
      callback_url_rejected: "Flutterwave rejected the payment return URL. No payment was taken.",
      customer_details_rejected: "Flutterwave rejected the customer details. Check the email and phone number.",
      request_validation_rejected: "Flutterwave rejected the checkout request. No payment was taken.",
      rate_limited: "Flutterwave is temporarily rate-limiting checkout. Wait before trying again.",
      provider_timeout: "Flutterwave did not confirm whether checkout was created. Do not retry yet; contact store support.",
      provider_server_error: "Flutterwave is temporarily unavailable. No payment was confirmed.",
      provider_unavailable: "Flutterwave is temporarily unavailable. No payment was confirmed."
    };
    if (error.message === "checkout_not_ready" || error.message === "order_creation_release_gate_closed") {
      paymentStatus.textContent = "Checkout is not enabled yet. No payment was taken.";
    } else if (error.message === "payment_provider_unavailable") {
      paymentStatus.textContent = providerMessages[error.reason] || "Flutterwave could not prepare checkout. No payment was confirmed.";
    } else {
      paymentStatus.textContent = "Checkout was not prepared. No payment was confirmed. You can retry or switch payment methods.";
    }
    const ambiguous = error.reason === "provider_timeout";
    if (!ambiguous) checkoutIdempotencyKey = globalThis.crypto.randomUUID();
    paymentContinue.disabled = ambiguous || checkoutStatus?.canSubmitOrder !== true;
    paymentContinue.textContent = ambiguous ? "Payment status needs checking" : "Continue to secure payment";
  }
});


subscribeToCart((next) => { cart = next; render(); });
loadActiveProducts().then((items) => { catalogue = items; render(); });
refreshCheckoutStatus();

mountWhatsAppContact();
