const form=document.querySelector("#tracking-form"),orderInput=document.querySelector("#tracking-order-number"),emailInput=document.querySelector("#tracking-email"),message=document.querySelector("#tracking-message"),result=document.querySelector("#tracking-result"),submit=document.querySelector("#tracking-submit");
const params=new URLSearchParams(location.search);if(params.get("order"))orderInput.value=params.get("order");if(params.get("payment")==="verified")message.textContent="Payment verified. Enter the email address used at checkout to view your order.";
function dateLabel(value){if(!value)return"Not yet recorded";const date=new Date(value);return Number.isNaN(date.getTime())?"Not yet recorded":new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(date);}
function statusLabel(status){return({paid:"Order confirmed",processing:"Preparing your order",shipped:"On its way",delivered:"Delivered",cancelled:"Cancelled",refunded:"Refunded"})[status]||"Order update";}
function node(tag,text,className){const el=document.createElement(tag);if(text!==undefined)el.textContent=text;if(className)el.className=className;return el;}
function renderOrder(order){
 result.replaceChildren();const heading=node("div",undefined,"tracking-result-heading");heading.append(node("h2","Order "+order.orderNumber),node("span",statusLabel(order.status),"tracking-status"));result.append(heading);
 const timeline=node("ol",undefined,"tracking-timeline");
 for(const [label,date,done] of [["Order confirmed",order.createdAt,true],["Being prepared",order.status==="paid"?null:order.updatedAt,["processing","shipped","delivered"].includes(order.status)],["Shipped",order.shippedAt,["shipped","delivered"].includes(order.status)],["Delivered",order.deliveredAt,order.status==="delivered"]]){
  const li=node("li",undefined,done?"is-complete":"");li.append(node("strong",label),node("time",dateLabel(date)));timeline.append(li);
 }result.append(timeline);
 const shipment=node("section",undefined,"tracking-shipment");shipment.append(node("h3","Shipment details"));
 if(order.trackingNumber||order.carrier){shipment.append(node("p",[order.carrier,order.trackingNumber].filter(Boolean).join(" · ")));if(order.trackingUrl){const a=node("a","Track with the carrier");a.href=order.trackingUrl;a.target="_blank";a.rel="noopener noreferrer";shipment.append(a);}}
 else shipment.append(node("p",order.status==="delivered"?"Delivery has been marked complete.":"Tracking details will appear here after your order has been dispatched."));
 result.append(shipment);
 if(order.items.length){const section=node("section",undefined,"tracking-items");section.append(node("h3","Items in this order"));const list=node("ul");for(const item of order.items)list.append(node("li",item.name+" × "+item.quantity));section.append(list);result.append(section);}
 result.hidden=false;
}
form.addEventListener("submit",async event=>{event.preventDefault();message.textContent="";result.hidden=true;submit.disabled=true;submit.textContent="Finding your order…";try{
 const response=await fetch("/api/order-tracking",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({orderNumber:orderInput.value,email:emailInput.value}),cache:"no-store"});const payload=await response.json();
 if(!response.ok||!payload.ok){message.textContent=response.status===429?"Too many attempts. Please try again later.":response.status===503?"Tracking is temporarily unavailable. Please try again later.":"We couldn't find a paid order with those details. Check the order number and email address.";return;}
 renderOrder(payload.order);message.textContent="";
 }catch{message.textContent="Tracking is temporarily unavailable. Please try again later.";}finally{submit.disabled=false;submit.textContent="View order status";}
});
