const order=document.querySelector("#faq-order-status");
const payments=document.querySelector("#faq-payment-status");
const confirmation=document.querySelector("#faq-confirmation-status");
(async()=>{
 try{
  const response=await fetch("/api/checkout-status?country=NG",{headers:{Accept:"application/json"},cache:"no-store"});
  if(!response.ok)throw new Error("checkout_status_unavailable");
  const data=await response.json();
  const methods=(data.providers||[]).filter(provider=>provider.enabled).map(provider=>provider.label+" ("+(provider.currencies||[]).join("/")+ ")");
  if(data.testMode){
   order.textContent="This is a non-production preview. Checkout is enabled only for sandbox test payments; no real customer charge is made. Do not use this preview to place a real customer order.";
   payments.textContent=methods.length?"Sandbox testing only: "+methods.join(" and ")+". Live customer payment options will be confirmed on the official store before launch.":"Live customer payment methods are not active.";
   confirmation.textContent=data.emailEnabled?"Sandbox order emails may be sent to the email address entered during testing. Test orders are not real customer purchases.":"Transactional email is disabled in this preview. Test orders do not trigger customer confirmation emails.";
  }else if(!data.canSubmitOrder){
   order.textContent="Online checkout is not currently enabled for live customer orders. We will open ordering after payment, database and fulfilment checks are complete. Do not send payment to an unofficial account.";
   payments.textContent="Payment options are not yet active for live customer checkout. Available methods and the currency to be charged will be shown before payment opens.";
   confirmation.textContent="Live order confirmation email will be enabled before customer checkout opens. For existing enquiries, contact hello@shopnexsora.store.";
  }else{
   order.textContent="Online checkout is available. Review the final order total and payment currency shown at checkout before confirming payment.";
   payments.textContent=methods.length?"Available payment methods: "+methods.join(" and ")+". The final charge currency is shown before payment.":"Available payment methods will be displayed at checkout.";
   confirmation.textContent=data.emailEnabled?"An order confirmation will be sent to the email address supplied at checkout.":"Order confirmation details will be shown after checkout; email notifications are not currently enabled.";
  }
 }catch{
  order.textContent="Online checkout availability is being checked. Do not send payment to an unofficial account or use an unverified payment link.";
  payments.textContent="Available payment methods and the currency to be charged will be shown clearly before payment.";
  confirmation.textContent="If you have placed an order and cannot find its confirmation, contact hello@shopnexsora.store with your order reference.";
 }
})();
