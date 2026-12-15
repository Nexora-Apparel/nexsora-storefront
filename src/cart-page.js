import { mountWhatsAppContact } from "./lib/whatsapp.js";

import { loadActiveProducts, isCatalogueLoaded, formatUsd } from "./data/products.js";
import { calculateCartSubtotal, updateCartQuantity, getCartLinePrice } from "./lib/cart.js";
import { readCart, writeCart, getCartItemCount, subscribeToCart } from "./lib/cart-store.js";

const lines = document.querySelector("#cart-lines");
const empty = document.querySelector("#cart-empty");
const summary = document.querySelector("#cart-summary");
const subtotal = document.querySelector("#cart-subtotal");
const checkoutButton = document.querySelector("#checkout-button");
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
    image.src = product.image;
    image.alt = product.imageAlt;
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
let preparedCheckout = null;
let checkoutIdempotencyKey = globalThis.crypto.randomUUID();
const testModeBadge = document.querySelector("#test-mode-badge");

function formatNgnMinor(amountMinor) {
  const hasKobo = amountMinor % 100 !== 0;
  return new Intl.NumberFormat("en-NG", {style:"currency",currency:"NGN",minimumFractionDigits:hasKobo?2:0,maximumFractionDigits:2}).format(amountMinor/100);
}
function convertMinorWithRate(amountMinor, rate) {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0 || typeof rate !== "string" || !/^\d{1,8}(?:\.\d{1,10})?$/.test(rate)) return null;
  const [whole,fraction=""] = rate.split(".");
  const scale=10n**BigInt(fraction.length), numerator=BigInt(whole+fraction)*BigInt(amountMinor);
  const rounded=(numerator+scale/2n)/scale;
  return rounded<=2147483647n?Number(rounded):null;
}
function resetPreparedCheckout() {
  preparedCheckout=null;
  checkoutIdempotencyKey=globalThis.crypto.randomUUID();
  paymentContinue.textContent=selectedProvider==="paystack"?"Prepare Paystack checkout":"Prepare secure payment";
  paymentContinue.disabled=checkoutStatus?.canSubmitOrder!==true||!selectedProvider;
  updateFinalAmount();
}

function currentCountryCode() {
  return paymentCountry.value === "OTHER" ? "" : paymentCountry.value;
}

function renderPaymentChoices() {
  providerOptions.replaceChildren();
  const providers = checkoutStatus?.providers || [];
  const enabled = providers.filter((provider) => provider.enabled === true);
  const preferredProvider = currentCountryCode() === "NG" ? "paystack" : "flutterwave";

  for (const provider of providers) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "payment-provider-option";
    button.disabled = provider.enabled !== true;
    button.setAttribute("aria-pressed", String(selectedProvider === provider.id));
    const title = document.createElement("strong");
    title.textContent = provider.label;
    const detail = document.createElement("span");
    detail.textContent = provider.enabled ? provider.currencies.join(" / ") : "Not available yet";
    button.append(title, detail);
    if (preferredProvider === provider.id) {
      const tag = document.createElement("small");
      tag.textContent = currentCountryCode() === "NG" ? "Recommended in Nigeria" : "Recommended internationally";
      button.append(tag);
    }
    button.addEventListener("click", () => {
      selectedProvider = provider.id;
      resetPreparedCheckout();
      renderPaymentChoices();
      renderPaymentCurrencies();
    });
    providerOptions.append(button);
  }
  if (!enabled.length) {
    selectedProvider = null;
    paymentCurrency.disabled = true;
    paymentCurrency.replaceChildren(new Option("No available currency", ""));
    paymentContinue.disabled = true;
    const note = document.createElement("p");
    note.className = "payment-unavailable";
    note.textContent = "Payments are not enabled yet. Both methods are shown for reference; no order or payment can be submitted.";
    providerOptions.append(note);
    return;
  }
  if (!enabled.some((provider) => provider.id === selectedProvider)) {
    selectedProvider = checkoutStatus.recommendedProvider && enabled.some((p) => p.id === checkoutStatus.recommendedProvider)
      ? checkoutStatus.recommendedProvider : enabled[0].id;
  }
  paymentContinue.disabled = checkoutStatus?.canSubmitOrder !== true || !selectedProvider;
  renderPaymentCurrencies();
}

function renderPaymentCurrencies() {
  const provider = (checkoutStatus?.providers || []).find((item) => item.id === selectedProvider && item.enabled);
  paymentCurrency.replaceChildren();
  if (!provider) {
    paymentCurrency.disabled = true;
    paymentCurrency.append(new Option("Select a provider first", ""));
    return;
  }
  paymentCurrency.disabled = provider.currencies.length < 2;
  for (const currency of provider.currencies) {
    paymentCurrency.append(new Option(currency, currency, false, currency === provider.defaultCurrency));
  }
  if (provider.id === "paystack") {
    paymentCurrency.value = "NGN";
    paymentCurrency.disabled = true;
  } else {
    paymentCurrency.value = provider.currencies.includes("USD") ? "USD" : provider.defaultCurrency;
  }
  updateFinalAmount();
}

function updateFinalAmount() {
  const currency=paymentCurrency.value, subtotalMinor=calculateCartSubtotal(cart,catalogue);
  if(preparedCheckout&&preparedCheckout.currency===currency){
    const exact=currency==="NGN"?formatNgnMinor(preparedCheckout.amountMinor):formatUsd(preparedCheckout.amountMinor);
    finalAmount.textContent="Total to pay: "+exact+" "+currency;
    paymentContinue.textContent="Pay "+exact+" with "+(selectedProvider==="paystack"?"Paystack":"Flutterwave");
    paymentContinue.disabled=false; return;
  }
  if(currency==="NGN"){
    const amount=checkoutStatus?.fxRate?convertMinorWithRate(subtotalMinor,checkoutStatus.fxRate):null;
    if(amount===null){finalAmount.textContent="The NGN total is temporarily unavailable. Please refresh the payment options.";paymentContinue.disabled=true;paymentContinue.textContent="NGN total unavailable";return;}
    const exact=formatNgnMinor(amount);finalAmount.textContent="Total to pay: "+exact+" NGN";
    paymentContinue.textContent="Prepare Paystack — "+exact+" NGN";paymentContinue.disabled=checkoutStatus?.canSubmitOrder!==true;return;
  }
  if(currency==="USD"){
    const exact=formatUsd(subtotalMinor);finalAmount.textContent="Total to pay: "+exact+" USD";
    paymentContinue.textContent="Prepare Flutterwave checkout";paymentContinue.disabled=checkoutStatus?.canSubmitOrder!==true;return;
  }
  finalAmount.textContent="Select a payment method to see your total.";paymentContinue.disabled=true;
}

async function refreshCheckoutStatus() {
  try {
    const response = await fetch("/api/checkout-status?country=" + encodeURIComponent(currentCountryCode()), { headers: { Accept: "application/json" }, cache: "no-store" });
    if (!response.ok) throw new Error("Checkout status request failed");
    checkoutStatus = await response.json();
    testModeBadge.hidden = checkoutStatus.testMode !== true;
    resetPreparedCheckout();
    renderPaymentChoices();
    paymentStatus.textContent = checkoutStatus.canSubmitOrder === true
      ? "Enter your details, review the confirmed total, then continue to secure payment."
      : "Payment is temporarily unavailable. Your bag is unchanged; please try again later.";
    updateFinalAmount();
  } catch {
    checkoutStatus = null;
    providerOptions.textContent = "Payment availability could not be verified. No provider can be selected.";
    paymentCurrency.disabled = true;
    paymentContinue.disabled = true;
    testModeBadge.hidden = true;
    finalAmount.textContent = "Payment availability could not be verified. Please try again shortly.";
  }
}

checkoutButton.addEventListener("click", async () => {
  if (typeof paymentDialog.showModal === "function") {
    paymentDialog.showModal();
    await refreshCheckoutStatus();
  }
});
paymentCountry.addEventListener("change", () => { resetPreparedCheckout(); refreshCheckoutStatus(); });
paymentCurrency.addEventListener("change", () => { resetPreparedCheckout(); updateFinalAmount(); });
Object.values(customerFields).forEach((field) => field.addEventListener("input", resetPreparedCheckout));
paymentContinue.addEventListener("click", async () => {
  if(preparedCheckout){globalThis.location.assign(preparedCheckout.checkoutUrl);return;}
  if (!checkoutStatus?.canSubmitOrder || !selectedProvider || !paymentCurrency.value) {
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
  paymentStatus.textContent = "Preparing your exact total and secure payment link…";
  try {
    const response=await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},credentials:"same-origin",body:JSON.stringify({customer,items,provider:selectedProvider,currency:paymentCurrency.value,idempotencyKey:checkoutIdempotencyKey})});
    const result=await response.json();
    if(!response.ok||result.ok!==true||typeof result.checkoutUrl!=="string"||!/^https:\/\//i.test(result.checkoutUrl)||!Number.isSafeInteger(result.amountMinor)||result.currency!==paymentCurrency.value)throw new Error(result.error||"checkout_request_failed");
    preparedCheckout={checkoutUrl:result.checkoutUrl,amountMinor:result.amountMinor,currency:result.currency};
    const exact=result.currency==="NGN"?formatNgnMinor(result.amountMinor):formatUsd(result.amountMinor);
    finalAmount.textContent="Total to pay: "+exact+" "+result.currency;
    paymentContinue.textContent="Pay "+exact+" with "+(result.provider==="paystack"?"Paystack":"Flutterwave");
    paymentContinue.disabled=false;
    paymentStatus.textContent="Your exact total is confirmed. Continue to the secure payment page when ready.";
  } catch(error) {
    paymentStatus.textContent=error.message==="checkout_not_ready"||error.message==="order_creation_release_gate_closed"?"Payment is temporarily unavailable. No payment was taken.":"We could not prepare payment. Your bag is unchanged; please try again.";
    paymentContinue.disabled=false;
  }
});


subscribeToCart((next) => { cart = next; resetPreparedCheckout(); render(); });
loadActiveProducts().then((items) => { catalogue = items; render(); });
refreshCheckoutStatus();

mountWhatsAppContact();
