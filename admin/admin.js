const authScreen=document.querySelector("#auth-screen"),adminShell=document.querySelector("#admin-shell"),loginForm=document.querySelector("#login-form"),setupForm=document.querySelector("#setup-form"),authError=document.querySelector("#auth-error"),setupError=document.querySelector("#setup-error"),signoutButton=document.querySelector("#signout-button"),ownerEmail=document.querySelector("#owner-email"),loginButton=loginForm.querySelector("button[type=submit]"),setupButton=setupForm.querySelector("button[type=submit]");
const links=[...document.querySelectorAll("[data-view]")],views=[...document.querySelectorAll(".view")],title=document.querySelector("#page-title");
const titles={overview:"Store overview",products:"Products",orders:"Orders & fulfilment",reviews:"Reviews & ratings",messages:"Customer messages",payments:"Payment checks",trust:"Trust centre",settings:"Store settings"};
function showView(name){if(!titles[name])return;views.forEach(v=>v.classList.toggle("active",v.id==="view-"+name));links.forEach(a=>a.classList.toggle("active",a.dataset.view===name));title.textContent=titles[name];if(name==="products")loadProducts();if(name==="orders"){loadOrders();loadCJOrderDrafts();}if(name==="trust")loadPolicies();if(name==="reviews")loadReviews();if(name==="messages")loadMessages();if(name==="payments")loadPaymentDiagnostics();if(name==="settings")loadHomepageMedia();}
function showLogin(message){adminShell.hidden=true;authScreen.hidden=false;loginForm.hidden=false;setupForm.hidden=true;authError.textContent=message||"";authError.hidden=!message;}
function showSetup(message){adminShell.hidden=true;authScreen.hidden=false;loginForm.hidden=true;setupForm.hidden=false;setupError.textContent=message||"";setupError.hidden=!message;}
function showAdmin(admin){authScreen.hidden=true;adminShell.hidden=false;ownerEmail.textContent=admin.email;showView(location.hash.slice(1)||"overview");loadOverview();}
async function loadOverview(){
 const setMetric=(id,value,status,error=false)=>{const number=document.querySelector("#"+id),note=document.querySelector("#"+id+"-status");if(number)number.textContent=value;if(note){note.textContent=status;note.classList.toggle("error",error);}};
 setMetric("overview-live-products","—","Loading catalogue…");
 setMetric("overview-orders","—","Loading fulfilment summary…");
 setMetric("overview-reviews","—","Loading review queue…");
 const jobs=[
  request("/api/admin/products").then(data=>{const products=Array.isArray(data.products)?data.products:[];const live=products.filter(product=>product.publish_status==="published").length;setMetric("overview-live-products",String(live),products.length+" catalogue record(s) connected");}).catch(error=>setMetric("overview-live-products","—",error.status===401?"Owner session expired. Sign in again.":"Catalogue data unavailable; retry after refreshing.",true)),
  request("/api/admin/orders").then(data=>{const summary=data.summary||{},byStatus=summary.byStatus||{};const verified=Number(summary.totalOrders||0);const awaiting=Number(byStatus.paid?.count||0);setMetric("overview-orders",String(verified),awaiting+" awaiting processing · verified payments only");}).catch(error=>setMetric("overview-orders","—",error.status===401?"Owner session expired. Sign in again.":"Order summary unavailable; retry after refreshing.",true)),
  request("/api/admin/reviews").then(data=>{const reviews=Array.isArray(data.reviews)?data.reviews:[];const pending=reviews.filter(review=>review.status==="pending"||review.status==="flagged").length;setMetric("overview-reviews",String(pending),pending+" pending or flagged · "+reviews.length+" loaded");}).catch(error=>setMetric("overview-reviews","—",error.status===401?"Owner session expired. Sign in again.":"Review summary unavailable; retry after refreshing.",true))
 ];
 await Promise.allSettled(jobs);
}
async function request(path,options){const response=await fetch(path,Object.assign({credentials:"same-origin"},options||{},{headers:Object.assign({"Content-Type":"application/json"},(options&&options.headers)||{})}));let data={};try{data=await response.json();}catch{}if(!response.ok){const e=new Error(data.error||"request_failed");e.status=response.status;e.data=data;throw e;}return data;}
const paymentDiagnosticStatus=document.querySelector("#payment-diagnostic-status");
const paymentDiagnosticReference=document.querySelector("#payment-diagnostic-reference");
const paymentDiagnosticResult=document.querySelector("#payment-diagnostic-result");
const paymentDiagnosticMessage=document.querySelector("#payment-diagnostic-message");
const refreshPaymentDiagnosticsButton=document.querySelector("#refresh-payment-diagnostics");
const reconcilePaymentReferenceButton=document.querySelector("#reconcile-payment-reference");
function showPaymentDiagnosticMessage(message,isError=false){
 if(!paymentDiagnosticMessage)return;
 paymentDiagnosticMessage.textContent=message;
 paymentDiagnosticMessage.hidden=!message;
 paymentDiagnosticMessage.classList.toggle("error",isError);
}
async function loadPaymentDiagnostics(){
 if(!paymentDiagnosticStatus)return;
 paymentDiagnosticStatus.textContent="Loading latest isolated attempt…";
 paymentDiagnosticReference.textContent="—";
 paymentDiagnosticResult.textContent="Not checked in this session";
 reconcilePaymentReferenceButton.hidden=true;
 reconcilePaymentReferenceButton.dataset.reference="";
 showPaymentDiagnosticMessage("");
 try{
  const data=await request("/api/admin/payments/flutterwave-live-test");
  paymentDiagnosticStatus.textContent=String(data.status||"unknown").toUpperCase()+" · "+String(data.amount||"0.10")+" "+String(data.currency||"USD");
  paymentDiagnosticReference.textContent=String(data.reference||"—");
  reconcilePaymentReferenceButton.dataset.reference=String(data.reference||"");
  reconcilePaymentReferenceButton.hidden=data.status!=="failed"||!data.reference;
  if(data.status==="successful")paymentDiagnosticResult.textContent="Ledger already records a successful verification";
  else if(data.status==="initiated")paymentDiagnosticResult.textContent="Checkout was initialized; do not initialize another attempt";
  else if(data.status==="failed")paymentDiagnosticResult.textContent="Failed initialization; provider lookup is available";
  else paymentDiagnosticResult.textContent="No provider reconciliation recorded";
 }catch(error){
  const code=String(error?.data?.error||error?.message||"request_failed");
  const status=Number(error?.status||0);
  paymentDiagnosticStatus.textContent=status===404&&code==="test_payment_not_found"?"No isolated test payment record exists":"Payment status unavailable";
  paymentDiagnosticResult.textContent="No provider lookup performed";
  let message="Payment diagnostics failed";
  if(status===401)message="Owner session expired. Sign in again.";
  else if(status===404&&code==="payment_diagnostics_not_configured")message="Payment diagnostics are not enabled on this Store Manager deployment.";
  else if(status===404&&code==="test_payment_not_found")message="No isolated payment record was found in this database.";
  else if(status===503)message="Payment diagnostics backend unavailable (503: "+code+").";
  else if(status)message="Payment diagnostics request failed (HTTP "+status+": "+code+").";
  else message="Payment diagnostics request failed before a server response. Check your connection and retry.";
  showPaymentDiagnosticMessage(message,true);
 }
}
if(refreshPaymentDiagnosticsButton)refreshPaymentDiagnosticsButton.addEventListener("click",loadPaymentDiagnostics);
if(reconcilePaymentReferenceButton)reconcilePaymentReferenceButton.addEventListener("click",async()=>{
 const reference=reconcilePaymentReferenceButton.dataset.reference;
 if(!reference)return;
 reconcilePaymentReferenceButton.disabled=true;
 reconcilePaymentReferenceButton.textContent="Checking provider…";
 showPaymentDiagnosticMessage("");
 try{
  const data=await request("/api/admin/payments/flutterwave-live-test?verifyReference="+encodeURIComponent(reference));
  const provider=data.provider||{};
  if(provider.found){
   paymentDiagnosticResult.textContent="Flutterwave found a transaction · "+String(provider.status||"status unknown")+" · "+String(provider.amountMinor===10?"USD 0.10":"amount requires review");
   showPaymentDiagnosticMessage(data.ledgerStatus==="successful"?"Provider-confirmed USD 0.10 payment reconciled successfully.":"A provider transaction exists. Do not retry; inspect its status before proceeding.",data.ledgerStatus!=="successful");
  }else{
   paymentDiagnosticResult.textContent="Flutterwave confirms no transaction for this reference";
   showPaymentDiagnosticMessage(data.retryEligible?"Reference lookup is not-found. The bounded retry policy still applies; this panel will not create another payment.":"No transaction found, but the ledger retry gate is not satisfied.",!data.retryEligible);
  }
 }catch(error){
  paymentDiagnosticResult.textContent="Provider lookup failed";
  showPaymentDiagnosticMessage(error.status===401?"Owner session expired. Sign in again.":"Flutterwave could not confirm this reference. Do not retry payment initialization.",true);
 }finally{
  reconcilePaymentReferenceButton.disabled=false;
  reconcilePaymentReferenceButton.textContent="Check reference with Flutterwave";
 }
});
links.forEach(link=>link.addEventListener("click",event=>{event.preventDefault();const name=link.dataset.view;history.replaceState({},"","#"+name);showView(name);}));
document.querySelectorAll("[data-go]").forEach(button=>button.addEventListener("click",()=>{const name=button.dataset.go;history.replaceState({},"","#"+name);showView(name);}));
loginForm.addEventListener("submit",async event=>{event.preventDefault();authError.hidden=true;loginButton.disabled=true;loginButton.textContent="Signing in…";const values=new FormData(loginForm);try{const data=await request("/api/admin/auth/login",{method:"POST",body:JSON.stringify({email:values.get("email"),password:values.get("password")})});showAdmin(data.admin);loginForm.reset();}catch(error){showLogin(error.status===401?"Email or password is incorrect.":"Sign-in is temporarily unavailable. Try again.");}finally{loginButton.disabled=false;loginButton.textContent="Sign in";}});
setupForm.addEventListener("submit",async event=>{event.preventDefault();setupError.hidden=true;const values=new FormData(setupForm),password=String(values.get("password")||""),confirmation=String(values.get("confirmPassword")||"");if(password!==confirmation){setupError.textContent="The passwords do not match.";setupError.hidden=false;return;}setupButton.disabled=true;setupButton.textContent="Creating owner account…";try{const data=await request("/api/admin/auth/setup",{method:"POST",headers:{"x-setup-token":String(values.get("setupToken")||"")},body:JSON.stringify({email:values.get("email"),password})});setupForm.reset();showAdmin(data.admin);}catch(error){const messages={403:"The setup token is invalid or setup access is not configured.",409:"An owner account already exists. Sign in instead.",400:"Enter a valid email and a password of at least 14 characters."};setupError.textContent=messages[error.status]||"Owner setup is temporarily unavailable. Check the details and try again.";setupError.hidden=false;}finally{setupButton.disabled=false;setupButton.textContent="Create owner account";}});
signoutButton.addEventListener("click",async()=>{signoutButton.disabled=true;try{await request("/api/admin/auth/logout",{method:"POST",body:"{}"});}finally{signoutButton.disabled=false;showLogin("You have signed out.");}});
(async()=>{try{const session=await request("/api/admin/auth/session");showAdmin(session.admin);return;}catch{}try{const status=await request("/api/admin/auth/setup-status");if(status.initialized)showLogin("");else showSetup("");}catch{showLogin("Admin sign-in is temporarily unavailable. Refresh this page shortly.");}})();


const productForm=document.querySelector("#product-form");
const productRows=document.querySelector("#product-rows");
const productMessage=document.querySelector("#product-status-message");
const productFormError=document.querySelector("#product-form-error");
const saveProductButton=document.querySelector("#save-product-button");
let productCache=[];
let productRequestSequence=0;
const usd=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});
const variantsEnabled=document.querySelector("#variants-enabled");
const variantEditor=document.querySelector("#variant-editor");
const variantRows=document.querySelector("#variant-rows");
function makeVariantRow(variant={}){
 const row=document.createElement("div");row.className="variant-row";
 const addField=(labelText,key,value,type="text")=>{
  const label=document.createElement("label");label.textContent=labelText;
  const input=document.createElement("input");input.dataset.variantField=key;input.type=type;
  if(type==="number"){input.min="0.01";input.step="0.01";}
  input.value=value??"";if(key==="label"||key==="price")input.required=true;
  label.append(input);row.append(label);
 };
 addField("Option name (e.g. Small / Black)","label",variant.label||"");
 addField("Price (USD)","price",variant.priceUsdCents!=null?(variant.priceUsdCents/100).toFixed(2):"","number");
 addField("Compare-at price (USD)","compareAt",variant.compareAtUsdCents!=null?(variant.compareAtUsdCents/100).toFixed(2):"","number");
 addField("Supplier variant SKU (optional)","sku",variant.sku||"");
 addField("Variant image URL (HTTPS)","imageUrl",variant.imageUrl||"");
 const stockLabel=document.createElement("label");stockLabel.textContent="Stock status";
 const stock=document.createElement("select");stock.dataset.variantField="stockStatus";
 for(const [value,label] of [["in-stock","In stock"],["out-of-stock","Out of stock"],["preorder","Pre-order"]]){const option=document.createElement("option");option.value=value;option.textContent=label;stock.append(option);}
 stock.value=variant.stockStatus||"in-stock";stockLabel.append(stock);row.append(stockLabel);
 if(variant.id){const id=document.createElement("input");id.type="hidden";id.dataset.variantField="id";id.value=variant.id;row.append(id);}
 const remove=document.createElement("button");remove.type="button";remove.className="table-action danger";remove.textContent="Remove";
 remove.addEventListener("click",()=>row.remove());row.append(remove);return row;
}
function setVariantEditor(variants=[]){
 variantRows.replaceChildren();for(const variant of variants)variantRows.append(makeVariantRow(variant));
 variantsEnabled.checked=variants.length>0;variantEditor.hidden=!variantsEnabled.checked;
}
variantsEnabled.addEventListener("change",()=>{
 variantEditor.hidden=!variantsEnabled.checked;
 if(variantsEnabled.checked&&!variantRows.children.length)variantRows.append(makeVariantRow());
});
document.querySelector("#add-variant-button").addEventListener("click",()=>variantRows.append(makeVariantRow()));
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function showProductMessage(message,isError=false){productMessage.textContent=message;productMessage.hidden=!message;productMessage.classList.toggle("error",isError);}
function productPayload(form){const data=new FormData(form);
 const variants=variantsEnabled.checked?[...variantRows.querySelectorAll(".variant-row")].map(row=>{
  const value=key=>row.querySelector(`[data-variant-field="${key}"]`)?.value??"";
  return {id:value("id")||undefined,label:value("label"),price:value("price"),compareAt:value("compareAt"),sku:value("sku"),imageUrl:value("imageUrl"),stockStatus:value("stockStatus")};
 }):[];
 return {name:data.get("name"),slug:data.get("slug"),description:data.get("description"),category:data.get("category"),
 price:data.get("price"),compareAt:data.get("compareAt"),stockStatus:data.get("stockStatus"),publishStatus:data.get("publishStatus"),
 supplierReference:data.get("supplierReference"),supplierCost:data.get("supplierCost"),supplierStockQuantity:data.get("supplierStockQuantity"),
 featured:data.has("featured"),variants};
}
async function loadProducts(){
 const sequence=++productRequestSequence;
 productRows.innerHTML='<tr><td colspan="6">Loading catalogue…</td></tr>';
 const params=new URLSearchParams();
 const q=document.querySelector("#product-search").value.trim();
 const category=document.querySelector("#product-category").value;
 const status=document.querySelector("#product-status").value;
 if(q)params.set("q",q);if(category)params.set("category",category);if(status)params.set("status",status);
 try{
  try{await request("/api/admin/products/media-cleanup",{method:"POST",body:"{}"});}catch{}
  const data=await request("/api/admin/products"+(params.size?"?"+params.toString():""));
  if(sequence!==productRequestSequence)return;
  productCache=data.products||[];
  if(!productCache.length){productRows.innerHTML='<tr><td colspan="6" class="table-empty">No products found. Add a product record to begin.</td></tr>';return;}
  productRows.innerHTML=productCache.map(p=>'<tr><td><strong>'+escapeHtml(p.name)+'</strong><small>'+escapeHtml(p.slug)+' · SKU: '+escapeHtml(p.dsers_sku||'pending migration')+'</small></td><td>'+escapeHtml(p.category)+'</td><td>'+usd.format(p.price_usd_cents/100)+'</td><td>'+escapeHtml(p.stock_status)+(p.supplier_stock_quantity!=null?' · supplier: '+Number(p.supplier_stock_quantity).toLocaleString('en-US'):'')+'</td><td><span class="status-pill '+escapeHtml(p.publish_status)+'">'+escapeHtml(p.publish_status)+'</span></td><td><button class="table-action" type="button" data-edit-product="'+escapeHtml(p.id)+'">Edit</button>'+(p.publish_status!=="archived"?' <button class="table-action danger" type="button" data-archive-product="'+escapeHtml(p.id)+'">Archive</button>':'')+'</td></tr>').join("");
 }catch(error){if(sequence!==productRequestSequence)return;productRows.innerHTML='<tr><td colspan="6" class="table-empty">Could not load products. Refresh the catalogue to retry.</td></tr>';showProductMessage("Catalogue request failed. Check your owner session and database connection.",true);}
}
function openProductEditor(product){
 productForm.reset();productFormError.hidden=true;
 const form=productForm.elements;
 form.id.value=product?.id||"";
 form.name.value=product?.name||"";
 form.slug.value=product?.slug||"";
 form.description.value=product?.description||"";
 form.category.value=product?.category||"home";
 form.price.value=product?(product.price_usd_cents/100).toFixed(2):"";
 form.compareAt.value=product?.compare_at_usd_cents?(product.compare_at_usd_cents/100).toFixed(2):"";
 form.stockStatus.value=product?.stock_status||"out-of-stock";
 form.publishStatus.value=product?.publish_status||"draft";
 form.featured.checked=Boolean(product?.featured);
 form.supplierReference.value=product?.supplier_reference||"";
 form.supplierCost.value=product?.supplier_cost_usd_cents!=null?(product.supplier_cost_usd_cents/100).toFixed(2):"";
 form.supplierStockQuantity.value=product?.supplier_stock_quantity??"";
 form.imageAlt.value=product?.image_alt||"";
 const savedVideoPreview=document.querySelector("#saved-product-video-preview");
 if(savedVideoPreview){if(product?.video_url){savedVideoPreview.src=product.video_url;savedVideoPreview.hidden=false;}else{savedVideoPreview.pause();savedVideoPreview.removeAttribute("src");savedVideoPreview.load();savedVideoPreview.hidden=true;}}
 const savedImagePreview=document.querySelector("#saved-product-image-preview");
 const savedImageStatus=document.querySelector("#saved-product-image-status");
 if(savedImagePreview){
  if(product?.image_url){savedImagePreview.src=product.image_url;savedImagePreview.alt=product.image_alt||product.name||"Saved product image";savedImagePreview.hidden=false;savedImageStatus.hidden=false;}
  else{savedImagePreview.removeAttribute("src");savedImagePreview.alt="";savedImagePreview.hidden=true;savedImageStatus.hidden=true;}
 }
  const imageList=document.querySelector("#product-image-list");
  if(imageList){
   imageList.replaceChildren();
   (Array.isArray(product?.images)?product.images:[]).forEach((item,index)=>{
    const card=document.createElement("div");card.className="product-image-item";
    const img=document.createElement("img");img.src=item.url;img.alt=item.alt||"Saved product image";img.loading="lazy";
    const controls=document.createElement("div");controls.className="product-image-item-controls";
    const label=document.createElement("small");label.textContent=index===0?"Primary image":"Gallery image "+(index+1);controls.append(label);
    if(index!==0){
     const primary=document.createElement("button");primary.type="button";primary.className="secondary";primary.textContent="Make primary";
     primary.addEventListener("click",async()=>{
      primary.disabled=true;primary.textContent="Updating…";
      try{
       await request("/api/admin/products/image",{method:"PATCH",body:JSON.stringify({productId:product.id,imageId:item.id})});
       showProductMessage("Primary product image updated.");await loadProducts();
       const latest=productCache.find(entry=>entry.id===product.id);if(latest)openProductEditor(latest);
      }catch(error){showProductMessage(error.status===401?"Your owner session has expired. Sign in again.":"Primary image could not be changed.",true);primary.disabled=false;primary.textContent="Make primary";}
     });
     controls.append(primary);
    }
    const removeImage=document.createElement("button");
    removeImage.type="button";removeImage.className="table-action danger";removeImage.textContent="Delete image";
    removeImage.setAttribute("aria-label","Delete "+(item.alt||"product image"));
    removeImage.addEventListener("click",async()=>{
     if(!confirm("Delete this image from "+(product.name||"this product")+"? This cannot be undone."))return;
     removeImage.disabled=true;removeImage.textContent="Deleting…";
     try{
      const query="?productId="+encodeURIComponent(product.id)+"&imageId="+encodeURIComponent(item.id);
      const result=await request("/api/admin/products/image"+query,{method:"DELETE"});
      await loadProducts();
      const latest=productCache.find(entry=>entry.id===product.id);
      if(latest)openProductEditor(latest);
      showProductMessage(result.cleanupQueued?"Product image deleted. Storage cleanup has been queued and will retry when Store Manager is opened.":"Product image deleted.");
     }catch(error){
      const messages={401:"Your owner session has expired. Sign in again.",409:"A published product must keep at least one image. Add another image or archive the product first.",404:"This image is no longer attached to the product. Refresh the catalogue."};
      showProductMessage(messages[error.status]||"The image could not be deleted. Refresh and retry.",true);
      removeImage.disabled=false;removeImage.textContent="Delete image";
     }
    });
    controls.append(removeImage);
    card.append(img,controls);imageList.append(card);
   });
  }
 setVariantEditor((product?.variants||[]).map(v=>({id:v.id,label:v.label,sku:v.sku,imageUrl:v.imageUrl,priceUsdCents:v.priceUsdCents,compareAtUsdCents:v.compareAtUsdCents,stockStatus:v.stockStatus})));
 const cjLinkEditor=document.querySelector("#cj-link-editor");
 if(cjLinkEditor){
  cjLinkEditor.hidden=false;
  document.querySelector("#cj-variant-map-rows").replaceChildren();
  document.querySelector("#cj-existing-mappings").replaceChildren();
  cjExistingMappings=[];
  const supplierReference=String(product?.supplier_reference||"");
  document.querySelector("#cj-link-identifier").value=supplierReference.startsWith("CJ:")?supplierReference.slice(3):"";
  document.querySelector("#cj-link-country").value=document.querySelector("#cj-search-country")?.value||"US";
  document.querySelector("#cj-link-origin").value="CN";
  document.querySelector("#cj-link-message").hidden=true;
  document.querySelector("#cj-save-mapping").disabled=true;
 }
 document.querySelector("#product-form-title").textContent=product?"Edit product":"Add product";
 productForm.hidden=false;productForm.scrollIntoView({behavior:"smooth",block:"start"});
 if(product?.id)loadCJExistingMappings(product);
}
function closeProductEditor(){productForm.hidden=true;productForm.reset();productFormError.hidden=true;}
document.querySelector("#add-product-button").addEventListener("click",()=>openProductEditor(null));
document.querySelector("#close-product-form").addEventListener("click",closeProductEditor);
document.querySelector("#cancel-product-form").addEventListener("click",closeProductEditor);
["product-search","product-category","product-status"].forEach(id=>document.querySelector("#"+id).addEventListener(id==="product-search"?"input":"change",()=>loadProducts()));
productRows.addEventListener("click",async event=>{
 const edit=event.target.closest("[data-edit-product]");
 if(edit){const product=productCache.find(p=>p.id===edit.dataset.editProduct);if(product)openProductEditor(product);return;}
 const archive=event.target.closest("[data-archive-product]");
 if(archive){
  const product=productCache.find(p=>p.id===archive.dataset.archiveProduct);if(!product)return;
  if(!confirm("Archive "+product.name+"? It will no longer be available as a live catalogue item."))return;
  archive.disabled=true;
  try{await request("/api/admin/products/"+encodeURIComponent(product.id),{method:"DELETE",body:"{}"});showProductMessage("Product archived.");await loadProducts();}
  catch(error){showProductMessage("Could not archive this product. Refresh and try again.",true);archive.disabled=false;}
 }
});
async function readUploadBase64(file,errorLabel){
 return new Promise((resolve,reject)=>{
  const reader=new FileReader();
  reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");
  reader.onerror=()=>reject(new Error(errorLabel+" could not be read."));
  reader.readAsDataURL(file);
 });
}
async function uploadProductImage(productId,file,form,makePrimary=true){
 if(!file)return;
 if(file.size>3*1024*1024)throw new Error("Each image must be 3 MB or smaller.");
 if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Use JPEG, PNG or WebP images.");
 const altText=String(form.elements.imageAlt.value||"").trim();
 if(altText.length<5)throw new Error("Add descriptive image alt text (at least 5 characters).");
 const data=await readUploadBase64(file,"Image");
 await request("/api/admin/products/image",{method:"POST",body:JSON.stringify({
  productId,contentType:file.type,data,altText,makePrimary
 })});
}
async function uploadProductVideo(productId,file){
 if(!file)return;
 if(file.size>3*1024*1024)throw new Error("Product video must be 3 MB or smaller.");
 if(!["video/mp4","video/webm"].includes(file.type))throw new Error("Use an MP4 or WebM product video.");
 const data=await readUploadBase64(file,"Video");
 await request("/api/admin/products/video",{method:"POST",body:JSON.stringify({
  productId,contentType:file.type,data
 })});
}
productForm.addEventListener("submit",async event=>{
 event.preventDefault();productFormError.hidden=true;saveProductButton.disabled=true;saveProductButton.textContent="Saving…";
 const form=productForm,id=form.elements.id.value,files=Array.from(form.elements.productImage.files||[]),videoFile=form.elements.productVideo.files[0];
 if(variantsEnabled.checked&&!variantRows.children.length){productFormError.textContent="Add at least one variant or switch variants off.";productFormError.hidden=false;saveProductButton.disabled=false;saveProductButton.textContent="Save product";return;}
 const payload=productPayload(form);
 try{
  let productId=id;
  if(!productId){
   if(files.length||videoFile){
    const draft=Object.assign({},payload,{publishStatus:"draft"});
    const created=await request("/api/admin/products",{method:"POST",body:JSON.stringify(draft)});
    productId=created.product.id;
    for(let index=0;index<files.length;index++){
     saveProductButton.textContent="Uploading image "+(index+1)+" of "+files.length+"…";
     await uploadProductImage(productId,files[index],form,index===0);
    }
    if(videoFile){saveProductButton.textContent="Uploading product video…";await uploadProductVideo(productId,videoFile);}
    if(payload.publishStatus!=="draft"){
     saveProductButton.textContent="Publishing…";
     await request("/api/admin/products/"+encodeURIComponent(productId),{method:"PATCH",body:JSON.stringify(payload)});
    }
   }else{
    await request("/api/admin/products",{method:"POST",body:JSON.stringify(payload)});
   }
  }else{
   for(let index=0;index<files.length;index++){
    saveProductButton.textContent="Uploading image "+(index+1)+" of "+files.length+"…";
    await uploadProductImage(productId,files[index],form,index===0);
   }
   if(videoFile){saveProductButton.textContent="Uploading product video…";await uploadProductVideo(productId,videoFile);}
   saveProductButton.textContent="Saving product…";
   await request("/api/admin/products/"+encodeURIComponent(productId),{method:"PATCH",body:JSON.stringify(payload)});
  }
  closeProductEditor();showProductMessage("Product saved successfully.");await loadProducts();
  if(productId){const savedProduct=productCache.find(item=>item.id===productId);if(savedProduct)openProductEditor(savedProduct);}
 }catch(error){
  const messages={
   400:"Check the product details. A published product must have an image and descriptive alt text.",
   401:"Your owner session has expired. Sign in again.",
   409:"That product URL slug is already in use. Change the slug and save again.",
   500:"The product update failed. Your saved product and uploaded images have been retained; refresh the catalogue before retrying."
  };
  productFormError.textContent=error.message||messages[error.status]||"The product could not be saved. Check the fields and storage configuration.";
  if(error.status)productFormError.textContent=messages[error.status]||productFormError.textContent;
  productFormError.hidden=false;
  await loadProducts();
 }finally{saveProductButton.disabled=false;saveProductButton.textContent="Save product";}
});


// Trust Centre: private drafts and explicitly published customer policies.
const policyForm=document.querySelector("#policy-form");
const policyKey=document.querySelector("#policy-key");
const policyTitle=document.querySelector("#policy-title");
const policyBody=document.querySelector("#policy-body");
const policyPublished=document.querySelector("#policy-published");
const policyStatus=document.querySelector("#trust-policy-status");
const policyMessage=document.querySelector("#policy-message");
const savePolicyButton=document.querySelector("#save-policy-button");
const policyDefaults={
 shipping:"Shipping & delivery",returns:"Returns & refunds",contact:"Contact & customer support",
 privacy:"Privacy notice",terms:"Terms of service"
};
let policyCache=[];
function showPolicyMessage(message,isError=false){
 policyMessage.textContent=message;policyMessage.hidden=!message;
 policyMessage.classList.toggle("error",isError);
}
function selectedPolicy(){return policyCache.find(item=>item.policy_key===policyKey.value)||{
 policy_key:policyKey.value,title:policyDefaults[policyKey.value],
 body:policyKey.value==="contact"?"Customer support: hello@shopnexsora.store\nEmail: hello@shopnexsora.store\nWhatsApp: https://wa.me/message/A5TPV2TKDRZVG1\n\nPlease contact us with the product name and your question. Product availability, delivery options and costs must be confirmed before an order is placed.":"",
 is_published:false
};}
function renderPolicyEditor(){
 const policy=selectedPolicy();
 policyTitle.value=policy.title||policyDefaults[policy.policy_key];
 policyBody.value=policy.body||"";
 policyPublished.checked=Boolean(policy.is_published);
 showPolicyMessage("");
}
function renderPolicyStatus(){
 const labels={shipping:"Shipping",returns:"Returns",contact:"Contact",privacy:"Privacy",terms:"Terms"};
 policyStatus.innerHTML=policyCache.map(policy=>'<article><span>'+escapeHtml(labels[policy.policy_key]||policy.policy_key)+'</span><strong class="status-pill '+(policy.is_published?"published":"draft")+'">'+(policy.is_published?"Published":"Private draft")+'</strong><small>'+(policy.updated_at?"Updated "+new Date(policy.updated_at).toLocaleDateString():"Not configured")+'</small></article>').join("");
}
async function loadPolicies(){
 policyStatus.innerHTML="<p>Loading policy status…</p>";
 try{
  const data=await request("/api/admin/policies");
  policyCache=data.policies||[];
  renderPolicyStatus();
  renderPolicyEditor();
 }catch(error){
  policyStatus.innerHTML='<p class="inline-status error">Could not load policy records. Check your owner session and database connection.</p>';
 }
}
policyKey.addEventListener("change",renderPolicyEditor);
policyForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const payload={policyKey:policyKey.value,title:policyTitle.value.trim(),body:policyBody.value,isPublished:policyPublished.checked};
 if(payload.isPublished&&payload.body.trim().length<40){showPolicyMessage("Add at least 40 characters of confirmed policy content before publishing.",true);return;}
 savePolicyButton.disabled=true;savePolicyButton.textContent="Saving…";
 try{
  const data=await request("/api/admin/policies",{method:"POST",body:JSON.stringify(payload)});
  policyCache=policyCache.filter(item=>item.policy_key!==data.policy.policy_key).concat(data.policy);
  renderPolicyStatus();renderPolicyEditor();
  showPolicyMessage(payload.isPublished?"Policy saved and published.":"Draft saved privately.");
 }catch(error){
  const messages={400:"Check the title and policy content. Published policies require at least 40 characters.",401:"Your owner session has expired. Sign in again."};
  showPolicyMessage(messages[error.status]||"Policy could not be saved. Check the database connection and try again.",true);
 }finally{savePolicyButton.disabled=false;savePolicyButton.textContent="Save policy";}
});


// Reviews & ratings moderation. All new submissions remain private until explicitly published.
const reviewList=document.querySelector("#review-list");
const reviewMessage=document.querySelector("#review-message");
let reviewCache=[];
let reviewSequence=0;
function showReviewMessage(message,isError=false){
 reviewMessage.textContent=message;reviewMessage.hidden=!message;reviewMessage.classList.toggle("error",isError);
}
async function loadReviews(){
 const sequence=++reviewSequence;
 reviewList.innerHTML='<div class="empty-state"><h3>Loading reviews…</h3></div>';
 const params=new URLSearchParams();
 const q=document.querySelector("#review-search").value.trim();
 const status=document.querySelector("#review-status").value;
 const rating=document.querySelector("#review-rating").value;
 if(q)params.set("q",q);if(status)params.set("status",status);if(rating!=="0")params.set("rating",rating);
 try{
  const data=await request("/api/admin/reviews"+(params.size?"?"+params.toString():""));
  if(sequence!==reviewSequence)return;
  reviewCache=data.reviews||[];
  if(!reviewCache.length){
   reviewList.innerHTML='<div class="empty-state"><span>☆</span><h3>No reviews found</h3><p>Customer submissions will appear here when the review intake is connected.</p></div>';
   return;
  }
  reviewList.innerHTML=reviewCache.map(r=>'<article class="review-card" data-review-card="'+escapeHtml(r.id)+'">'+
   '<div class="review-card-head"><div><strong>'+escapeHtml(r.customer_name)+'</strong><small>'+escapeHtml(r.customer_email)+' · '+new Date(r.created_at).toLocaleString()+'</small></div>'+
   '<span class="status-pill '+escapeHtml(r.status)+'">'+escapeHtml(r.status)+'</span></div>'+
   '<div class="review-card-meta"><span class="review-stars" aria-label="'+r.rating+' out of 5 stars">'+('★'.repeat(r.rating))+('☆'.repeat(5-r.rating))+'</span><span>'+escapeHtml(r.product_name)+'</span>'+
   '<span>'+ (r.verification_status==="verified-purchase"?"Verified purchase":"Unverified purchase")+'</span></div>'+
   '<p class="review-copy">'+escapeHtml(r.review_text)+'</p>'+
   '<label>Moderation status<select data-review-status>'+["pending","published","rejected","flagged"].map(s=>'<option value="'+s+'" '+(r.status===s?"selected":"")+'>'+s+'</option>').join("")+'</select></label>'+
   '<label>Public owner reply<textarea data-review-reply rows="3" maxlength="2000" placeholder="Write a response from NEXSORA">'+escapeHtml(r.owner_reply||"")+'</textarea></label>'+
   '<div class="review-card-actions"><button class="primary" type="button" data-save-review>Save review</button></div></article>').join("");
 }catch(error){
  if(sequence!==reviewSequence)return;
  reviewList.innerHTML='<div class="empty-state"><h3>Review feed unavailable</h3><p>Could not load reviews. Check your owner session and database connection.</p></div>';
 }
}
["review-search","review-status","review-rating"].forEach(id=>document.querySelector("#"+id).addEventListener(id==="review-search"?"input":"change",loadReviews));
reviewList.addEventListener("click",async event=>{
 const button=event.target.closest("[data-save-review]");
 if(!button)return;
 const card=button.closest("[data-review-card]");
 const id=card?.dataset.reviewCard;
 if(!id)return;
 const status=card.querySelector("[data-review-status]").value;
 const ownerReply=card.querySelector("[data-review-reply]").value;
 button.disabled=true;button.textContent="Saving…";
 try{
  await request("/api/admin/reviews",{method:"PATCH",body:JSON.stringify({id,status,ownerReply})});
  showReviewMessage("Review moderation and reply saved.");
  await loadReviews();
 }catch(error){
  showReviewMessage(error.status===401?"Your owner session has expired. Sign in again.":"Review could not be saved. Refresh and try again.",true);
  button.disabled=false;button.textContent="Save review";
 }
});



function formatChargedAmount(payment){
 if(!payment||!payment.currency||!Number.isSafeInteger(Number(payment.amountMinor)))return "Payment amount unavailable";
 const currency=String(payment.currency).trim().toUpperCase();
 if(!/^[A-Z]{3}$/.test(currency))return "Payment amount unavailable";
 return new Intl.NumberFormat("en-US",{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(payment.amountMinor)/100);
}
function orderTimeline(order){
 const stamp=(label,value)=>value?'<span><strong>'+label+'</strong><small>'+escapeHtml(new Date(value).toLocaleString())+'</small></span>':'';
 return '<div class="order-timeline">'+stamp("Order received",order.created_at)+stamp("Payment verified",order.payment_verified_at)+stamp("Shipped",order.shipped_at)+stamp("Delivered",order.delivered_at)+'</div>';
}
function paymentEmailDraft(order){
 const first=(order.customer_name||"there").split(" ")[0];
 const lines=["Subject: NEXSORA order "+order.order_number+" — payment received","","Hello "+first+",","","We have confirmed payment for your NEXSORA order "+order.order_number+".","", "Order summary:",...(order.items||[]).map(item=>"- "+item.name+(item.variantLabel?" — "+item.variantLabel:"")+" × "+item.quantity),"Catalogue order value: "+usd.format(order.total_usd_cents/100),"Charged amount: "+formatChargedAmount(order.payment),"","We are preparing the order for manual supplier fulfilment. We will share tracking details when the parcel has been dispatched.","","If you have a question, contact hello@shopnexsora.store.","","NEXSORA Customer Support"];
 return lines.join("\n");
}
function shippingEmailDraft(order){
 const first=(order.customer_name||"there").split(" ")[0];
 return ["Subject: Your NEXSORA order "+order.order_number+" has shipped","","Hello "+first+",","","Your NEXSORA order "+order.order_number+" has been marked as shipped.","","Carrier: "+(order.fulfillment_carrier||"Not provided"),"Tracking number: "+(order.tracking_number||"Not provided"),...(order.tracking_url?["Track your parcel: "+order.tracking_url]:[]),"","If tracking information does not appear immediately, check again with the carrier later. For help, contact hello@shopnexsora.store.","","NEXSORA Customer Support"].join("\n");
}
function deliveredEmailDraft(order){
 const first=(order.customer_name||"there").split(" ")[0];
 return ["Subject: Your NEXSORA order "+order.order_number+" is marked delivered","","Hello "+first+",","","The carrier/order record for your NEXSORA order "+order.order_number+" has been marked as delivered.","","If you have not received the parcel, reply to this email so we can investigate with the carrier.","","Thank you for shopping with NEXSORA.","","NEXSORA Customer Support"].join("\n");
}

// Manual fulfilment: only payment-verified orders are listed or mutable.
const orderList=document.querySelector("#order-list");
const ordersMessage=document.querySelector("#orders-message");
let orderCache=[];
let orderSequence=0;
function showOrdersMessage(message,isError=false){
 ordersMessage.textContent=message;ordersMessage.hidden=!message;ordersMessage.classList.toggle("error",isError);
}
function orderAddress(value){
 if(!value)return "Shipping address not recorded";
 if(typeof value==="string"){try{value=JSON.parse(value);}catch{return "Shipping address unavailable";}}
 return [value.line1,value.line2,value.city,value.region,value.postalCode,value.countryName||value.countryCode].filter(Boolean).join(", ");
}
function renderPaymentDetails(payment){
 if(!payment||typeof payment!=="object")return '<p class="policy-editor-note">Payment record details are unavailable.</p>';
 const currency=String(payment.currency||"").trim().toUpperCase();
 const validCurrency=/^[A-Z]{3}$/.test(currency);
 const amount=Number(payment.amountMinor);
 const formattedAmount=validCurrency&&Number.isSafeInteger(amount)&&amount>=0
  ?new Intl.NumberFormat("en-US",{style:"currency",currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(amount/100)
  :"Amount unavailable";
 const provider=payment.provider==="paystack"?"Paystack":payment.provider==="flutterwave"?"Flutterwave":"Unknown provider";
 const status=String(payment.status||"unknown").replace(/[^a-z_]/g," ");
 const reference=String(payment.reference||"");
 const transactionId=String(payment.transactionId||"");
 return '<div class="policy-editor-note"><strong>Payment record</strong><p>'+
  '<span>Provider: '+escapeHtml(provider)+'</span><br>'+
  '<span>Charged amount: '+escapeHtml(formattedAmount)+'</span><br>'+
  '<span>Payment status: '+escapeHtml(status)+'</span>'+
  (reference?'<br><span>Provider reference: '+escapeHtml(reference)+'</span>':'')+
  (transactionId?'<br><span>Transaction ID: '+escapeHtml(transactionId)+'</span>':'')+
  '</p></div>';
}
function orderAttentionReasons(order){
 const reasons=[];
 if(order.status==="shipped"&&(!String(order.fulfillment_carrier||"").trim()||!String(order.tracking_number||"").trim()))reasons.push("Shipment carrier or tracking number missing");
 if(order.status==="delivered"&&!order.delivered_at)reasons.push("Delivery timestamp missing");
 return reasons;
}
function renderOrder(order){
 const destination=String(order.shipping_address?.countryCode||order.shipping_address?.country_code||"").toUpperCase();
 const canPrepareCJ=/^[A-Z]{2}$/.test(destination)&&destination!=="NG"&&order.status==="paid";
 const allowed=order.status==="paid"?"processing":order.status==="processing"?"shipped":order.status==="shipped"?"delivered":"";
 const items=(order.items||[]).map(item=>escapeHtml(item.name)+(item.variantLabel?" — "+escapeHtml(item.variantLabel):"")+" × "+Number(item.quantity)).join("<br>");
 return '<article class="review-card order-card" data-order-card="'+escapeHtml(order.id)+'">'+
  '<div class="review-card-head"><div><strong>'+escapeHtml(order.order_number)+'</strong><small>'+new Date(order.created_at).toLocaleString()+' · '+escapeHtml(order.customer_name||"Customer")+' · '+escapeHtml(order.customer_email)+' · '+escapeHtml(order.customer_phone||"Phone not provided")+'</small></div><span class="status-pill '+escapeHtml(order.status)+'">'+escapeHtml(order.status)+'</span></div>'+
  '<div class="review-card-meta"><span>Order value: '+usd.format(order.total_usd_cents/100)+'</span><span>Payment verified</span></div>'+
  renderPaymentDetails(order.payment)+orderTimeline(order)+
  (orderAttentionReasons(order).length?'<div class="order-attention-flags"><strong>Needs attention</strong><ul>'+orderAttentionReasons(order).map(reason=>'<li>'+escapeHtml(reason)+'</li>').join("")+'</ul></div>':'')+
  '<p class="review-copy">'+items+'</p><p><strong>Ship to:</strong> '+escapeHtml(orderAddress(order.shipping_address))+'</p>'+
  '<div class="editor-grid">'+
   '<label>Supplier order reference (optional)<input data-supplier-ref maxlength="160" value="'+escapeHtml(order.supplier_order_reference||'')+'" placeholder="Enter only if the supplier provides one"></label>'+
   '<label>Carrier<input data-carrier maxlength="100" value="'+escapeHtml(order.fulfillment_carrier||'')+'" placeholder="Carrier name"></label>'+
   '<label>Tracking number<input data-tracking maxlength="160" value="'+escapeHtml(order.tracking_number||'')+'" placeholder="Tracking number"></label>'+
   '<label>Tracking URL<input data-tracking-url maxlength="1000" type="url" value="'+escapeHtml(order.tracking_url||'')+'" placeholder="https://…"></label>'+
  '</div><label>Internal fulfilment notes<textarea data-fulfilment-notes rows="2" maxlength="2000" placeholder="Private supplier or fulfilment notes">'+escapeHtml(order.fulfillment_notes||'')+'</textarea></label>'+
  (allowed?'<label>Next stage<select data-next-status><option value="'+allowed+'">'+(allowed==="processing"?"Mark supplier order placed":allowed==="shipped"?"Mark shipped":"Mark delivered")+'</option></select></label>':'<p class="policy-editor-note">This order is marked delivered. Tracking details can still be corrected.</p>')+
  '<div class="review-card-actions"><button class="primary" type="button" data-save-order>Save fulfilment details</button>'+(canPrepareCJ?'<button class="secondary" type="button" data-refresh-cj-freight>Refresh consolidated CJ freight</button><button class="secondary" type="button" data-prepare-cj-draft>Prepare CJ review draft</button>':'')+'</div>'+
  '<div class="policy-editor-note"><strong>Customer email drafts · manual send</strong><p>Copy a draft below and send it from your verified support mailbox. No email is sent by this workspace.</p>'+
  (order.payment_verified_at?'<label>Payment confirmation<textarea readonly rows="5" data-email-payment>'+escapeHtml(paymentEmailDraft(order))+'</textarea></label><button class="secondary" type="button" data-copy-email="payment">Copy payment email</button>':'')+
  (order.status==="shipped"||order.status==="delivered"?'<label>Shipment update<textarea readonly rows="5" data-email-shipping>'+escapeHtml(shippingEmailDraft(order))+'</textarea></label><button class="secondary" type="button" data-copy-email="shipping">Copy shipment email</button>':'')+
  (order.status==="delivered"?'<label>Delivery confirmation<textarea readonly rows="5" data-email-delivered>'+escapeHtml(deliveredEmailDraft(order))+'</textarea></label><button class="secondary" type="button" data-copy-email="delivered">Copy delivery email</button>':'')+
  '</div></article>';
}
let orderReportPage=1;
let orderReportTotalPages=1;
const orderReportSummary=document.querySelector("#order-report-summary");
const orderPageStatus=document.querySelector("#order-page-status");
const orderPrevPage=document.querySelector("#order-prev-page");
const orderNextPage=document.querySelector("#order-next-page");
const orderAttentionOnly=document.querySelector("#order-attention-only");
const orderAttentionSummary=document.querySelector("#order-attention-summary");
function formatTransitDuration(seconds){
 const totalHours=Math.max(0,Math.round(Number(seconds||0)/3600));
 if(!Number.isFinite(totalHours))return "Not available";
 const days=Math.floor(totalHours/24),hours=totalHours%24;
 return days?days+"d "+hours+"h":totalHours+"h";
}
function renderOrderReportSummary(summary={}){
 const stages=summary.byStatus||{},performance=summary.fulfilmentPerformance||{};
 const money=value=>usd.format(Number(value||0)/100);
 const transitSamples=Number(performance.completedTransitSamples||0);
 const averageTransit=transitSamples?formatTransitDuration(performance.averageTransitSeconds):"Not available";
 orderReportSummary.innerHTML=[
  ["Verified orders",Number(summary.totalOrders||0).toLocaleString("en-US")],
  ["Order value (USD)",money(summary.totalOrderValueUsdCents)],
  ["Awaiting processing",Number(stages.paid?.count||0).toLocaleString("en-US")],
  ["Processing",Number(stages.processing?.count||0).toLocaleString("en-US")],
  ["Shipped",Number(stages.shipped?.count||0).toLocaleString("en-US")],
  ["Delivered",Number(stages.delivered?.count||0).toLocaleString("en-US")],
  ["Shipments with tracking",Number(performance.trackedShipmentCount||0).toLocaleString("en-US")],
  ["Average recorded transit",averageTransit+(transitSamples?" (n="+transitSamples+")":"")]
 ].map(([label,value])=>'<article class="metric"><span>'+escapeHtml(label)+'</span><strong>'+escapeHtml(value)+'</strong></article>').join("");
 const exceptions=summary.exceptions||{};
 const incompleteTracking=Number(exceptions.incompleteShipmentTracking||0);
 const missingDelivery=Number(exceptions.missingDeliveryTimestamp||0);
 orderAttentionSummary.textContent="Operational exceptions: "+incompleteTracking+" incomplete shipment records · "+missingDelivery+" missing delivery timestamps. Supplier order references are optional and never block fulfilment. Counts follow the selected search and date range.";
}
document.querySelector("#refresh-cj-order-drafts").addEventListener("click",loadCJOrderDrafts);
document.querySelector("#cj-order-draft-list").addEventListener("click",async event=>{
 const button=event.target.closest("[data-submit-cj-order]");
 if(!button)return;
 const orderId=button.dataset.orderId;
 if(!orderId||!window.confirm("Create an unpaid supplier order in CJ for this verified customer order? This will create the CJ order and payment record, but will NOT charge your CJ wallet. You must pay manually in My CJ."))return;
 button.disabled=true;button.textContent="Submitting to CJ…";
 try{
  const result=await request("/api/admin/cj/order-submit",{method:"POST",body:JSON.stringify({orderId})});
  showOrdersMessage((result.duplicate?"CJ submission already exists. ":"CJ order created. ")+(result.cjOrderId?"CJ order ID: "+result.cjOrderId+". ":"")+"Manual supplier payment is still required; no CJ balance was charged.");
 }catch(error){
  showOrdersMessage("CJ submission was not completed: "+(error.data?.error||"cj_manual_submission_failed"));
 }finally{await loadCJOrderDrafts();}
});
async function loadCJOrderDrafts(){
 const container=document.querySelector("#cj-order-draft-list");
 if(!container)return;
 container.innerHTML='<div class="empty-state"><p>Loading prepared supplier drafts…</p></div>';
 try{
  const data=await request("/api/admin/cj/order-drafts");
  const drafts=Array.isArray(data.drafts)?data.drafts:[];
  container.innerHTML=drafts.length?drafts.map(draft=>{
   const payload=draft.draft_payload||{},lines=Array.isArray(payload.lines)?payload.lines:[];
   const items=lines.map(line=>'<li><strong>'+escapeHtml(line.productName||"Product")+'</strong>'+(line.variantLabel?' · '+escapeHtml(line.variantLabel):'')+' × '+Number(line.quantity)+'<div class="cj-mapping-meta">CJ variant '+escapeHtml(line.supplierVariantId||"—")+' · Supplier cost '+usd.format(Number(line.supplierUnitCostUsdCents||0)/100)+'</div><div class="cj-mapping-meta">Warehouse stock '+Number(line.supplierInventory?.cjWarehouse||0).toLocaleString("en-US")+' · Factory stock '+Number(line.supplierInventory?.factory||0).toLocaleString("en-US")+' · '+escapeHtml(line.sourcingNote||"")+'</div></li>').join("");
   return '<article class="review-card"><div class="review-card-head"><div><strong>'+escapeHtml(draft.order_number)+'</strong><small>'+escapeHtml(draft.destination_country)+' · Prepared '+new Date(draft.created_at).toLocaleString()+'</small></div><span class="status-pill">'+escapeHtml(draft.status)+'</span></div><p><strong>Ship to:</strong> '+escapeHtml(orderAddress(payload.recipient?.address||{}))+'</p><ul>'+items+'</ul><div class="review-card-meta"><span>Goods: '+usd.format(Number(payload.supplierGoodsTotalUsdCents||0)/100)+'</span><span>Consolidated freight: '+usd.format(Number(payload.supplierFreightTotalUsdCents||0)/100)+'</span></div><p class="cj-mapping-meta">Carrier: '+escapeHtml(payload.freight?.carrier||"—")+' · Transit estimate: '+Number(payload.freight?.estimatedMinDays||0)+'–'+Number(payload.freight?.estimatedMaxDays||0)+' days · Parcel weight: '+Number(payload.freight?.weightGrams||0)+' g</p><p class="cj-mapping-meta">CJ order: '+escapeHtml(draft.cj_order_id||"Not submitted") + ' · CJ state: '+escapeHtml(draft.cj_order_status||draft.status) + ' · CJ payment ID: '+escapeHtml(draft.cj_pay_id||"—") + '</p>'+(draft.cj_payable_amount_usd!=null?'<p class="cj-mapping-meta">Manual payment due: '+usd.format(Number(draft.cj_payable_amount_usd))+(draft.cj_payment_expires_at?' · Expires '+new Date(draft.cj_payment_expires_at).toLocaleString():'')+'</p>':'') +(draft.cj_error_message?'<p class="policy-editor-note">CJ hold: '+escapeHtml(draft.cj_error_message)+'</p>':'')+'<p class="policy-editor-note">'+escapeHtml(payload.instructions||"Owner review only; no supplier order placed.")+"</p>"+(["pending_review","blocked","cj_created","cj_in_cart"].includes(draft.status)?'<div class="review-card-actions"><button class="primary" type="button" data-submit-cj-order data-order-id="'+escapeHtml(draft.order_id)+'">Create CJ order for manual payment</button></div>':draft.status==="submitting"?'<p class="policy-editor-note">CJ submission is processing. Refresh before retrying.</p>':draft.status==="awaiting_manual_payment"?'<p class="policy-editor-note">CJ order is unpaid. Open My CJ → Orders and complete the supplier payment manually.</p>':'')+"</article>";
  }).join(""):'<div class="empty-state"><h3>No supplier drafts prepared</h3><p>Eligible international orders appear after exact CJ mapping approval, fresh stock verification and a current destination freight quote.</p></div>';
 }catch(error){container.innerHTML='<div class="empty-state"><p>Supplier draft list unavailable. Confirm the Production schema migration is applied and refresh.</p></div>';}
}
async function loadOrders(){
 const sequence=++orderSequence;
 orderList.innerHTML='<div class="empty-state"><h3>Loading verified orders…</h3></div>';
 const params=new URLSearchParams(),q=document.querySelector("#order-search").value.trim(),status=document.querySelector("#order-status").value;
 const dateFrom=document.querySelector("#order-date-from").value,dateTo=document.querySelector("#order-date-to").value;
 if(q)params.set("q",q);if(status)params.set("status",status);
 if(orderAttentionOnly.checked)params.set("attentionOnly","true");
 if(dateFrom)params.set("dateFrom",dateFrom);if(dateTo)params.set("dateTo",dateTo);
 params.set("page",String(orderReportPage));params.set("pageSize","25");
 try{
  const data=await request("/api/admin/orders?"+params.toString());
  if(sequence!==orderSequence)return;
  orderCache=data.orders||[];
  renderOrderReportSummary(data.summary||{});
  orderReportTotalPages=Math.max(1,Number(data.pagination?.totalPages||1));
  orderPageStatus.textContent="Page "+orderReportPage+" of "+orderReportTotalPages+" · "+Number(data.pagination?.totalOrders||0).toLocaleString("en-US")+" orders";
  orderPrevPage.disabled=orderReportPage<=1;
  orderNextPage.disabled=orderReportPage>=orderReportTotalPages;
  orderList.innerHTML=orderCache.length?orderCache.map(renderOrder).join(""):'<div class="empty-state"><h3>No verified orders found</h3><p>Try a different search or date range. Only payment-verified orders appear in this history.</p></div>';
 }catch(error){
  if(sequence!==orderSequence)return;
  orderList.innerHTML='<div class="empty-state"><h3>Order history unavailable</h3><p>Could not load the report. Check the date range, owner session and database connection.</p></div>';
 }
}
function resetOrderReportPage(){orderReportPage=1;loadOrders();}
["order-search","order-status","order-date-from","order-date-to","order-attention-only"].forEach(id=>document.querySelector("#"+id).addEventListener(id==="order-search"?"input":"change",resetOrderReportPage));
document.querySelector("#refresh-orders").addEventListener("click",loadOrders);
orderPrevPage.addEventListener("click",()=>{if(orderReportPage>1){orderReportPage--;loadOrders();}});
orderNextPage.addEventListener("click",()=>{if(orderReportPage<orderReportTotalPages){orderReportPage++;loadOrders();}});
orderList.addEventListener("click",async event=>{
 const freightButton=event.target.closest("[data-refresh-cj-freight]");
 if(freightButton){
  const card=freightButton.closest("[data-order-card]"),orderId=card?.dataset.orderCard;
  if(!orderId)return;
  freightButton.disabled=true;freightButton.textContent="Calculating parcel freight…";
  try{const result=await request("/api/admin/cj/order-freight/refresh",{method:"POST",body:JSON.stringify({orderId})});showOrdersMessage("Saved "+(result.quotes||[]).length+" consolidated freight option(s) for "+result.destinationCountry+" from "+(result.originCountry||"the resolved CJ origin")+" ("+(result.originSource||"verified stock")+") using "+result.weightGrams+" g across the complete order.");}
  catch(error){const messages={order_payment_not_fully_verified:"Only fully verified paid orders can be quoted.",nigeria_orders_are_owner_fulfilled:"Nigerian orders must be fulfilled locally.",unsupported_destination_country:"This destination is not enabled for CJ freight yet.",exact_cj_variant_mapping_and_cost_required:"Approve an exact CJ mapping and record its supplier cost for every order line.",mixed_or_invalid_supplier_origins:"All items in one CJ parcel must share a supported origin.",no_common_cj_freight_origin_for_order:"No single country has stock for every item in this order. The parcel cannot be quoted as one shipment.",cj_variant_inventory_unavailable:"CJ could not verify stock for one exact variant. Refresh its mapping and try again.",cj_no_warehouse_or_factory_stock:"Neither the selected warehouse nor a factory has stock for this exact variant."};showOrdersMessage(messages[error.message]||"Consolidated freight could not be refreshed. Check each CJ mapping and its variant details.",true);}
  finally{freightButton.disabled=false;freightButton.textContent="Refresh consolidated CJ freight";}
  return;
 }
 const prepareButton=event.target.closest("[data-prepare-cj-draft]");
 if(prepareButton){
  const card=prepareButton.closest("[data-order-card]"),orderId=card?.dataset.orderCard;
  if(!orderId)return;
  prepareButton.disabled=true;prepareButton.textContent="Preparing…";
  try{const result=await request("/api/admin/cj/order-drafts",{method:"POST",body:JSON.stringify({orderId})});showOrdersMessage(result.duplicate?"An owner-review CJ draft already exists for this order.":"CJ supplier draft prepared for owner review. No supplier order or payment was made.");await loadCJOrderDrafts();}
  catch(error){const messages={nigeria_orders_are_owner_fulfilled:"Nigerian orders are fulfilled locally and cannot enter CJ.",exact_cj_variant_mapping_not_owner_approved:"Approve the exact CJ variant mapping first.",supplier_inventory_refresh_required:"Refresh supplier stock before preparing the draft.",fresh_destination_freight_quote_required:"Refresh freight for this order destination first.",fresh_order_freight_quote_required:"Refresh consolidated freight for the complete order first.",order_changed_since_freight_quote:"The order or its CJ mapping changed after freight was quoted. Refresh the quote.",recipient_shipping_address_incomplete:"The recipient name, phone and complete delivery address are required before preparing a supplier draft.",order_payment_not_fully_verified:"Payment verification is incomplete.",supplier_reported_stock_insufficient:"Supplier-reported stock is below the order quantity."};showOrdersMessage(messages[error.message]||"CJ draft could not be prepared. Check mapping, stock and destination freight.",true);}
  finally{prepareButton.disabled=false;prepareButton.textContent="Prepare CJ review draft";}
  return;
 }
 const copyButton=event.target.closest("[data-copy-email]");
 if(copyButton){
  const card=copyButton.closest("[data-order-card]");
  const kind=copyButton.dataset.copyEmail;
  const field=card?.querySelector(kind==="payment"?"[data-email-payment]":kind==="shipping"?"[data-email-shipping]":"[data-email-delivered]");
  if(!field)return;
  try{await navigator.clipboard.writeText(field.value);showOrdersMessage("Email draft copied. Send it manually from your verified support mailbox.");}
  catch{field.focus();field.select();showOrdersMessage("Clipboard access was blocked. The draft is selected; copy it manually.",true);}
  return;
 }
 const button=event.target.closest("[data-save-order]");if(!button)return;
 const card=button.closest("[data-order-card]"),id=card?.dataset.orderCard;if(!id)return;
 const payload={id,supplierOrderReference:card.querySelector("[data-supplier-ref]").value,fulfillmentCarrier:card.querySelector("[data-carrier]").value,trackingNumber:card.querySelector("[data-tracking]").value,trackingUrl:card.querySelector("[data-tracking-url]").value,fulfillmentNotes:card.querySelector("[data-fulfilment-notes]").value};
 const next=card.querySelector("[data-next-status]");if(next)payload.status=next.value;
 button.disabled=true;button.textContent="Saving…";
 try{await request("/api/admin/orders",{method:"PATCH",body:JSON.stringify(payload)});showOrdersMessage("Fulfilment details saved.");await loadOrders();}
 catch(error){showOrdersMessage(error.status===409?"Order update blocked. Confirm payment verification and the permitted next status.":"Could not save fulfilment details. Refresh and try again.",true);button.disabled=false;button.textContent="Save fulfilment details";}
});


// Homepage media manager: uploads remain owner-authenticated and public URLs expose no private inventory.
const homepageMediaForm=document.querySelector("#homepage-media-form");
const socialLinksForm=document.querySelector("#social-links-form");
const socialLinksMessage=document.querySelector("#social-links-message");
const saveSocialLinksButton=document.querySelector("#save-social-links");
const homepageMediaMessage=document.querySelector("#homepage-media-message");
const homepageMediaButton=document.querySelector("#save-homepage-media");
const homepageSlots=[
  {key:"hero",file:"heroImage",alt:"heroAlt",preview:"hero-image-preview",fallback:"NEXSORA everyday essentials"},
  {key:"home",file:"homeImage",alt:"homeAlt",preview:"home-image-preview",fallback:"Home essentials collection"},
  {key:"lifestyle",file:"lifestyleImage",alt:"lifestyleAlt",preview:"lifestyle-image-preview",fallback:"Lifestyle finds collection"},
  {key:"care",file:"careImage",alt:"careAlt",preview:"care-image-preview",fallback:"Personal care collection"}
];
function homepageMediaNotice(message,isError=false){homepageMediaMessage.textContent=message;homepageMediaMessage.hidden=!message;homepageMediaMessage.classList.toggle("error",isError);}
function setHomepagePreview(slot,url,alt){
  const image=document.getElementById(slot.preview);
  if(!image)return;
  if(url){image.onerror=()=>{image.hidden=true;image.removeAttribute("src");};image.onload=()=>{image.hidden=false;};image.src=url;image.alt=alt||slot.fallback;image.hidden=false;}
  else{image.onerror=null;image.onload=null;image.removeAttribute("src");image.hidden=true;}
}
async function loadHomepageMedia(){
  try{
    const data=await request("/api/admin/homepage");
    const c=data.content||{};
    loadSocialLinks(c.social_links || {});
    const fields={
      hero:["hero_image_url","hero_image_alt"],
      home:["home_collection_image_url","home_collection_image_alt"],
      lifestyle:["lifestyle_collection_image_url","lifestyle_collection_image_alt"],
      care:["care_collection_image_url","care_collection_image_alt"]
    };
    for(const slot of homepageSlots){
      const [urlKey,altKey]=fields[slot.key];
      homepageMediaForm.elements[slot.alt].value=c[altKey]||slot.fallback;
      if(slot.key==="hero" && homepageMediaForm.elements.heroImageUrl) homepageMediaForm.elements.heroImageUrl.value=c[urlKey]||"";
      setHomepagePreview(slot,c[urlKey],c[altKey]);
      const panel=homepageMediaForm.querySelector(`[data-homepage-slot="${slot.key}"]`);
      const remove=panel?.querySelector("[data-remove-homepage-image]");
      if(remove)remove.hidden=!c[urlKey];
    }
    homepageMediaNotice("");
  }catch(error){homepageMediaNotice("Homepage images could not be loaded. Check your owner session and database connection.",true);}
}
const socialPlatforms=["instagram","tiktok","facebook","youtube","x","linkedin","pinterest"];
function showSocialLinksMessage(message,isError=false){
  socialLinksMessage.textContent=message;
  socialLinksMessage.hidden=!message;
  socialLinksMessage.classList.toggle("error",isError);
}
function loadSocialLinks(links){
  for(const platform of socialPlatforms){
    socialLinksForm.elements[platform].value=typeof links?.[platform]==="string"?links[platform]:"";
  }
  showSocialLinksMessage("");
}
socialLinksForm.addEventListener("submit",async event=>{
  event.preventDefault();
  saveSocialLinksButton.disabled=true;
  saveSocialLinksButton.textContent="Saving social links…";
  const socialLinks={};
  for(const platform of socialPlatforms){
    socialLinks[platform]=String(socialLinksForm.elements[platform].value||"").trim();
  }
  try{
    await request("/api/admin/homepage",{method:"POST",body:JSON.stringify({action:"save_social_links",socialLinks})});
    showSocialLinksMessage("Social links saved. Refresh the public homepage to view the changes.");
  }catch(error){
    const messages={400:"One or more URLs are invalid. Use the matching platform's official HTTPS profile URL.",401:"Your owner session has expired. Sign in again."};
    showSocialLinksMessage(messages[error.status]||"Could not save social links. Check your connection and try again.",true);
  }finally{
    saveSocialLinksButton.disabled=false;
    saveSocialLinksButton.textContent="Save social links";
  }
});

homepageMediaForm.elements.heroImageUrl?.addEventListener("input",()=>{
  const url=String(homepageMediaForm.elements.heroImageUrl.value||"").trim();
  try{const parsed=new URL(url);if(parsed.protocol==="https:")setHomepagePreview(homepageSlots[0],parsed.toString(),homepageMediaForm.elements.heroAlt.value);}catch{}
});
homepageMediaForm.elements.heroImage?.addEventListener("change",()=>{
  const file=homepageMediaForm.elements.heroImage.files?.[0];
  if(file && ["image/jpeg","image/png","image/webp"].includes(file.type))setHomepagePreview(homepageSlots[0],URL.createObjectURL(file),homepageMediaForm.elements.heroAlt.value);
});
function readImageAsBase64(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result||"").split(",")[1]||"");
    reader.onerror=()=>reject(new Error("The image file could not be read."));
    reader.readAsDataURL(file);
  });
}
homepageMediaForm.addEventListener("click",async event=>{
  const button=event.target.closest("[data-remove-homepage-image]");
  if(!button)return;
  const slot=homepageSlots.find(item=>item.key===button.dataset.removeHomepageImage);
  if(!slot)return;
  if(!confirm("Remove the saved "+slot.fallback.toLowerCase()+" image? The original design artwork will show again."))return;
  button.disabled=true;
  try{
    await request("/api/admin/homepage",{method:"POST",body:JSON.stringify({action:"remove",imageKey:slot.key})});
    setHomepagePreview(slot,null,"");
    homepageMediaForm.elements[slot.alt].value=slot.fallback;
    homepageMediaForm.elements[slot.file].value="";
    button.hidden=true;
    homepageMediaNotice("Saved image removed. The original homepage artwork will show again.");
  }catch(error){
    homepageMediaNotice(error.status===401?"Your owner session has expired. Sign in again.":"Could not remove this image. Refresh and try again.",true);
  }finally{button.disabled=false;}
});
homepageMediaForm.addEventListener("submit",async event=>{
  event.preventDefault();
  homepageMediaButton.disabled=true;
  homepageMediaButton.textContent="Saving images…";
  try{
    for(const slot of homepageSlots){
      const file=homepageMediaForm.elements[slot.file].files[0];
      const altText=String(homepageMediaForm.elements[slot.alt].value||"").trim();
      if(altText.length<5)throw new Error("Each image needs a descriptive alt text of at least 5 characters.");
      if(slot.key==="hero"){
        const imageUrl=String(homepageMediaForm.elements.heroImageUrl?.value||"").trim();
        if(file){
          if(file.size>3*1024*1024)throw new Error("The hero image must be 3 MB or smaller.");
          if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Use a JPEG, PNG or WebP hero image.");
          const data=await readImageAsBase64(file);
          await request("/api/admin/homepage",{method:"POST",body:JSON.stringify({imageKey:"hero",contentType:file.type,data,altText})});
          setHomepagePreview(slot,URL.createObjectURL(file),altText);
          homepageMediaForm.elements.heroImageUrl.value="";
          homepageMediaForm.elements.heroImage.value="";
        }else if(imageUrl){
          const parsed=new URL(imageUrl);
          if(parsed.protocol!=="https:")throw new Error("Use a secure HTTPS image URL.");
          await request("/api/admin/homepage",{method:"POST",body:JSON.stringify({action:"save_url",imageKey:"hero",imageUrl:parsed.toString(),altText})});
          setHomepagePreview(slot,parsed.toString(),altText);
        }
        continue;
      }
      if(!file)continue;
      if(file.size>3*1024*1024)throw new Error("Each image must be 3 MB or smaller.");
      if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Use JPEG, PNG or WebP images.");
      const data=await readImageAsBase64(file);
      await request("/api/admin/homepage",{method:"POST",body:JSON.stringify({imageKey:slot.key,contentType:file.type,data,altText})});
      setHomepagePreview(slot,URL.createObjectURL(file),altText);
      homepageMediaForm.elements[slot.file].value="";
    }
    homepageMediaNotice("Homepage banner and collection images saved. Refresh the public homepage to view the changes.");
  }catch(error){homepageMediaNotice(error.message||"Could not save homepage images. Check storage and try again.",true);}
  finally{homepageMediaButton.disabled=false;homepageMediaButton.textContent="Save homepage banner & images";}
});

const cjCheckConnectionButton=document.querySelector("#cj-check-connection");
const cjConnectionStatus=document.querySelector("#cj-connection-status");
function cjConnectionNotice(message,isError=false){
 cjConnectionStatus.textContent=message;cjConnectionStatus.hidden=!message;cjConnectionStatus.classList.toggle("error",isError);
}
cjCheckConnectionButton.addEventListener("click",async()=>{
 cjCheckConnectionButton.disabled=true;cjCheckConnectionButton.textContent="Checking…";cjConnectionNotice("");
 try{
  const data=await request("/api/admin/cj/connection");
  if(!data.connected){cjConnectionNotice("CJ API is not connected on this deployment. CJ_API_KEY is not configured.",true);return;}
  const balance=Number(data.balance?.amountUsd);
  cjConnectionNotice("CJ API connected. Account balance: "+(Number.isFinite(balance)?usd.format(balance):"not reported")+". No balance has been used.");
 }catch(error){
  if(error.status===401){cjConnectionNotice("Your owner session has expired. Sign in again.",true);return;}
  const detail=error.data||{};
  const providerCode=Number(detail.providerCode);
  const codeText=Number.isFinite(providerCode)&&providerCode>0?" CJ error code: "+providerCode+".":"";
  const reason=detail.error==="cj_authentication_failed"?"CJ rejected the server-side API key or its authorization.":detail.error==="cj_api_key_missing"?"CJ_API_KEY is missing from this deployment.":"CJ authentication could not be completed; check the deployment and network response.";
  cjConnectionNotice(reason+codeText+(detail.requestId?" Reference: "+detail.requestId:""),true);
 }
 finally{cjCheckConnectionButton.disabled=false;cjCheckConnectionButton.textContent="Check CJ connection";}
});


/* CJ catalogue discovery. Search results never create, publish, connect or order products automatically. */
const cjSearchForm=document.querySelector("#cj-search-form");
const cjSearchResults=document.querySelector("#cj-search-results");
const cjSearchMessage=document.querySelector("#cj-search-message");
const cjSearchButton=document.querySelector("#cj-search-button");
let cjSearchCache=[];
function cjMessage(message,isError=false){
 cjSearchMessage.textContent=message;cjSearchMessage.hidden=!message;cjSearchMessage.classList.toggle("error",isError);
}
function cjFirstValue(item,keys){
 for(const key of keys){const value=item?.[key];if(value!==undefined&&value!==null&&String(value).trim()!=="")return value;}
 return null;
}
function cjFindArray(value,depth=0){
 if(depth>4||value==null)return [];
 if(Array.isArray(value)){for(const item of value){const nested=cjFindArray(item,depth+1);if(nested.length)return nested;}return value.filter(item=>item&&typeof item==="object");}
 if(typeof value!=="object")return [];
 for(const key of ["list","productList","records","content","items","data"]){
  const found=cjFindArray(value[key],depth+1);if(found.length)return found;
 }
 return [];
}
function cjMoney(value){
 const n=Number(String(value??"").replace(/[^0-9.]/g,""));
 return Number.isFinite(n)&&n>0?n:null;
}
function cjProductFields(item){
 const id=String(cjFirstValue(item,["pid","productId","id"])||"");
 const sku=String(cjFirstValue(item,["productSku","sku","spu"])||"");
 const name=String(cjFirstValue(item,["productName","nameEn","name","title"])||"CJ product");
 const price=cjMoney(cjFirstValue(item,["sellPrice","productSellPrice","price","productPrice","nowPrice"]));
 const stockRaw=cjFirstValue(item,["warehouseInventoryNum","inventoryNum","stock","inventory"]);
 const stock=stockRaw==null?null:Number(stockRaw);
 const description=String(cjFirstValue(item,["description","productDescription","productDesc"])||"").replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/\s+/g," ").trim();
  const imageRaw=cjFirstValue(item,["productImage","productImageUrl","bigImage","image","imageUrl","coverImage"]);
  const imageList=Array.isArray(item.productImageList)?item.productImageList:[];
  const imageCandidates=[imageRaw,...imageList.map(entry=>typeof entry==="string"?entry:entry?.url||entry?.imageUrl)];
  const image=imageCandidates.find(url=>typeof url==="string"&&/^https:\/\//i.test(url))||"";
  return {id,sku,name,price,stock:Number.isSafeInteger(stock)&&stock>=0?stock:null,description,image};
}
function renderCJResults(items){
 cjSearchCache=(Array.isArray(items)?items:[]).map(cjProductFields).filter(p=>p.id||p.sku);
 if(!cjSearchCache.length){
  cjSearchResults.innerHTML='<p class="table-empty">CJ returned no readable product records. Refine the keyword or inspect the CJ API response.</p>';return;
 }
 cjSearchResults.innerHTML=cjSearchCache.map((p,index)=>'<article class="cj-result-card cj-result-card-with-image">'+
  (p.image?'<img class="cj-result-image" src="'+escapeHtml(p.image)+'" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<div class="cj-result-image cj-result-image-empty" aria-label="No supplier image available">Image unavailable</div>')+
  '<div class="cj-result-copy"><strong>'+escapeHtml(p.name)+'</strong><div class="cj-result-meta">'+
  (p.id?'CJ ID: '+escapeHtml(p.id):'')+(p.sku?' · SKU: '+escapeHtml(p.sku):'')+
  (p.price?' · CJ price: '+usd.format(p.price):' · Price not supplied')+
  (p.stock!==null?' · Reported stock: '+p.stock.toLocaleString("en-US"):' · Stock not supplied')+
  '</div><small>Search result only. Variant availability, exact landed cost, destination shipping, specifications and image rights still require verification.</small></div>'+
  '<button class="secondary" type="button" data-cj-prepare="'+index+'">Prepare draft</button></article>').join("");
}

cjSearchForm.addEventListener("submit",async event=>{
 event.preventDefault();
 const keyword=document.querySelector("#cj-search-query").value.trim();
 const countryCode=document.querySelector("#cj-search-country").value;
 const maxPriceValue=document.querySelector("#cj-search-max-price").value;
 if(keyword.length<2){cjMessage("Enter at least two characters to search CJ.",true);return;}
 const params=new URLSearchParams({q:keyword,countryCode,page:"1",pageSize:"20"});
 if(maxPriceValue!==""&&Number.isFinite(Number(maxPriceValue))&&Number(maxPriceValue)>0)params.set("maxPrice",String(Number(maxPriceValue)));
 cjSearchButton.disabled=true;cjSearchButton.textContent="Searching…";cjMessage("");
 cjSearchResults.innerHTML='<p class="table-empty">Searching the CJ catalogue…</p>';
 try{
  const data=await request("/api/admin/cj/catalog?"+params.toString());
  const items=cjFindArray(data.catalog);
  renderCJResults(items);
  cjMessage("CJ search completed. "+cjSearchCache.length+" readable product(s) returned.");
 }catch(error){
  const reason=String(error.message||"");
  const message=error.status===401?"Your owner session has expired. Sign in again."
   :reason==="cj_api_key_missing"?"CJ API key is not configured for this Preview deployment."
   :reason==="cj_authentication_failed"?"CJ rejected the configured API key. The key must be checked in Vercel."
   :reason==="cj_api_request_failed"?"CJ rejected the catalogue search request. Check the CJ account/API access and retry."
   :"CJ catalogue is temporarily unavailable. Retry the search shortly.";
  cjSearchResults.innerHTML='<p class="table-empty">'+escapeHtml(message)+'</p>';
  cjMessage(message,true);
 }finally{cjSearchButton.disabled=false;cjSearchButton.textContent="Search CJ";}
});

cjSearchResults.addEventListener("click",event=>{
 const button=event.target.closest("[data-cj-prepare]");
 if(!button)return;
 const item=cjSearchCache[Number(button.dataset.cjPrepare)];
 if(!item)return;
 openProductEditor(null);
 const fields=productForm.elements;
 fields.name.value=String(item.name||"").slice(0,180);
 fields.slug.value=String(item.name||"").toLowerCase().normalize("NFKD").replace(/[\\u0300-\\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,160);
 fields.description.value=String(item.description||("Supplier listing for "+item.name+". Verify specifications before publishing.")).slice(0,5000);
 fields.supplierReference.value=item.id?"CJ:"+item.id:(item.sku?"CJ:"+item.sku:"");
 fields.supplierCost.value=item.price?item.price.toFixed(2):"";
 fields.price.value="";
 fields.stockStatus.value="out-of-stock";
 fields.publishStatus.value="draft";
 showProductMessage("CJ draft prepared. Set your NEXSORA retail price, verify the details and upload an approved product image before publishing.");
});

 const cjLoadVariantsButton=document.querySelector("#cj-load-variants");
 const cjSaveMappingButton=document.querySelector("#cj-save-mapping");
 const cjLinkIdentifier=document.querySelector("#cj-link-identifier");
 const cjLinkCountry=document.querySelector("#cj-link-country");
 const cjLinkOrigin=document.querySelector("#cj-link-origin");
 const cjApprovalDestination=document.querySelector("#cj-approval-destination");
 const cjLinkMessage=document.querySelector("#cj-link-message");
 const cjVariantMapRows=document.querySelector("#cj-variant-map-rows");
 let cjLoadedDetail=null,cjLoadedVariants=[],cjExistingMappings=[];
 function cjLinkStatus(message,isError=false){
  cjLinkMessage.textContent=message;cjLinkMessage.hidden=!message;cjLinkMessage.classList.toggle("error",isError);
 }
 function renderCJVariantMappings(product){
  const storeVariants=Array.isArray(product?.variants)&&product.variants.length?product.variants:[{id:"",label:"Default product option"}];
  const supplierVariants=cjLoadedVariants.map(variant=>({
   id:String(variant.vid||variant.id||""),
   sku:String(variant.variantSku||variant.sku||""),
   label:String(variant.variantNameEn||variant.variantName||variant.variantKey||variant.variantSku||variant.sku||"CJ variant"),
   price:Number(variant.variantSellPrice)
  })).filter(variant=>variant.id);
  if(!supplierVariants.length){
   cjVariantMapRows.innerHTML='<p class="table-empty">CJ returned no readable variants for this product.</p>';
   cjSaveMappingButton.disabled=true;return;
  }
  cjVariantMapRows.innerHTML=storeVariants.map((store,index)=>{
   const selected=cjExistingMappings.find(mapping=>String(mapping.store_variant_id||"")===String(store.id||""));
   const options=supplierVariants.map(variant=>'<option value="'+escapeHtml(variant.id)+'" '+(selected&&String(selected.supplier_variant_id)===variant.id?"selected":"")+'>'+escapeHtml(variant.label)+(variant.sku?" · "+escapeHtml(variant.sku):"")+(Number.isFinite(variant.price)&&variant.price>=0?" · "+usd.format(variant.price):"")+'</option>').join("");
   return '<label class="full-label">'+escapeHtml(store.label||"Product option "+(index+1))+'<select data-cj-variant-select data-store-variant="'+escapeHtml(store.id||"")+'"><option value="">Choose a CJ variant</option>'+options+'</select></label>';
  }).join("");
  const updateReady=()=>{
   const selects=[...cjVariantMapRows.querySelectorAll("[data-cj-variant-select]")];
   const values=selects.map(select=>select.value);
   cjSaveMappingButton.disabled=!selects.length||values.some(value=>!value)||new Set(values).size!==values.length;
  };
  cjVariantMapRows.onchange=updateReady;
  updateReady();
  cjLinkStatus("Loaded "+supplierVariants.length+" CJ variant(s). Match every NEXSORA option before saving a pending mapping.");
 }
 const cjExistingMappingsContainer=document.querySelector("#cj-existing-mappings");
function renderCJExistingMappings(product){
 if(!cjExistingMappingsContainer)return;
 if(!cjExistingMappings.length){cjExistingMappingsContainer.innerHTML='<div class="cj-mapping-actions"><button class="secondary" type="button" disabled>Register this product with CJ and connect exact variants</button></div><p class="policy-editor-note">Save exact CJ variant mappings first. Registration, stock refresh and destination-specific freight tools will then become available for this product.</p>';return;}
 const storeVariants=Array.isArray(product?.variants)?product.variants:[];
 const nativeConnectionAction='<div class="cj-mapping-actions"><button class="secondary" type="button" data-cj-register-connect>Register this product with CJ and connect exact variants</button></div>';
 cjExistingMappingsContainer.innerHTML=nativeConnectionAction+cjExistingMappings.map(mapping=>{
  const store=storeVariants.find(v=>String(v.id||"")===String(mapping.store_variant_id||""));
  const label=store?.label||"Default product option";
  const cost=mapping.supplier_cost_usd_cents==null?"Supplier cost not recorded":usd.format(Number(mapping.supplier_cost_usd_cents)/100)+" supplier cost";
  const stock="CJ warehouse: "+Number(mapping.supplier_cj_stock_quantity||0).toLocaleString("en-US")+" · Factory: "+Number(mapping.supplier_factory_stock_quantity||0).toLocaleString("en-US");
  const checked=mapping.supplier_inventory_checked_at?" · checked "+new Date(mapping.supplier_inventory_checked_at).toLocaleString():" · not checked";
  const approval=mapping.mapping_status==="verified"?'<span class="status-pill">Owner approved</span>':'<button class="secondary" type="button" data-cj-approve-mapping="'+escapeHtml(mapping.id)+'">Approve mapping</button>';
  return '<article class="cj-mapping-card" data-cj-mapping-card="'+escapeHtml(mapping.id)+'"><div><strong>'+escapeHtml(label)+'</strong><div class="cj-mapping-meta">CJ variant '+escapeHtml(mapping.supplier_variant_id)+' · '+escapeHtml(mapping.supplier_variant_sku||"SKU unavailable")+' · '+escapeHtml(cost)+'</div><div class="cj-mapping-meta">'+escapeHtml(stock+checked)+'</div></div><div class="cj-mapping-actions"><button class="secondary" type="button" data-cj-refresh-stock="'+escapeHtml(mapping.id)+'">Refresh stock</button><button class="secondary" type="button" data-cj-refresh-freight="'+escapeHtml(mapping.id)+'">Refresh freight</button><button class="secondary" type="button" data-cj-load-freight="'+escapeHtml(mapping.id)+'">Load saved freight</button>'+approval+'</div><div class="cj-mapping-quotes" data-cj-freight-results="'+escapeHtml(mapping.id)+'"></div></article>';
 }).join("");
}
async function loadCJExistingMappings(product){
 const productId=String(product?.id||"");
 if(!productId)return;
 try{
  const data=await request("/api/admin/cj/mappings?productId="+encodeURIComponent(productId));
  if(String(productForm.elements.id.value)!==productId)return;
  cjExistingMappings=Array.isArray(data.mappings)?data.mappings:[];
  if(cjExistingMappings[0]?.warehouse_country){cjLinkOrigin.value=cjExistingMappings[0].warehouse_country;}
  renderCJExistingMappings(product);
  if(cjExistingMappings.length){
   const pending=cjExistingMappings.filter(mapping=>mapping.mapping_status!=="verified").length;
   cjLinkStatus("Loaded "+cjExistingMappings.length+" saved CJ variant mapping(s). "+pending+" pending owner review. Refresh stock and freight for each mapped variant.");
  }else{
   cjExistingMappingsContainer.replaceChildren();
  }
 }catch(error){
  if(String(productForm.elements.id.value)!==productId)return;
  cjExistingMappings=[];
  renderCJExistingMappings(product);
  cjLinkStatus(error.status===401?"Owner session expired. Sign in again.":"Saved CJ mappings could not be loaded. Refresh the product editor and retry.",true);
 }
}
async function loadCJFreightQuotes(mappingId){
 const productId=productForm.elements.id.value;
 const target=cjExistingMappingsContainer.querySelector('[data-cj-freight-results="'+CSS.escape(mappingId)+'"]');
 if(!target)return;
 target.textContent="Loading saved freight quotes…";
 try{
  const data=await request("/api/admin/cj/shipping-quotes?productId="+encodeURIComponent(productId)+"&mappingId="+encodeURIComponent(mappingId));
  const quotes=Array.isArray(data.quotes)?data.quotes:[];
  if(!quotes.length){target.textContent="No saved freight quotes for this variant.";return;}
  target.innerHTML=quotes.map(q=>{
   const days=Number(q.estimated_delivery_min_days)+"–"+Number(q.estimated_delivery_max_days)+" days";
   const roles=Array.isArray(q.quote_roles)?q.quote_roles.join(", "):"";
   const expiry=q.is_expired?"Expired":"Valid until "+new Date(q.expires_at).toLocaleString();
   return '<div class="cj-mapping-quote"><span>'+escapeHtml(q.destination_country+" · from "+q.origin_country+" origin · "+q.logistics_name+" · "+days+" · "+roles+" · "+expiry)+'</span><strong>'+usd.format(Number(q.shipping_cost_usd_cents)/100)+'</strong></div>';
  }).join("");
 }catch(error){target.textContent=error.status===401?"Owner session expired. Sign in again.":"Could not load saved freight quotes."; }
}
cjExistingMappingsContainer.addEventListener("click",async event=>{
 const nativeButton=event.target.closest("[data-cj-register-connect]");
 if(nativeButton){
  if(!window.confirm("Register this NEXSORA product and its saved variants in the NEXSORA CJ API shop, then connect each exact CJ variant? This does not create an order or charge money."))return;
  nativeButton.disabled=true;nativeButton.textContent="Registering and verifying…";
  try{
   const data=await request("/api/admin/cj/store-connection",{method:"POST",body:JSON.stringify({productId:productForm.elements.id.value})});
   cjLinkStatus("CJ API connection verified: "+Number(data.connections?.length||0)+" exact variants linked to CJ product "+String(data.cjProductSku||data.cjProductId)+". No order or payment was created.");
   const product=productCache.find(p=>p.id===productForm.elements.id.value);
   if(product)await loadCJExistingMappings(product);
  }catch(error){
   const detail=error.data||{};
   cjLinkStatus("CJ API connection failed at "+String(detail.stage||"an unknown stage")+(detail.error?": "+detail.error:"")+(detail.cjCode?"; CJ code "+detail.cjCode:"")+(detail.requestId?"; request "+detail.requestId:"")+". Existing NEXSORA mappings were not auto-approved.",true);
   nativeButton.disabled=false;nativeButton.textContent="Register this product with CJ and connect exact variants";
  }
  return;
 }
 const stockButton=event.target.closest("[data-cj-refresh-stock]");
 const freightButton=event.target.closest("[data-cj-refresh-freight]");
 const loadButton=event.target.closest("[data-cj-load-freight]");
 const approveButton=event.target.closest("[data-cj-approve-mapping]");
 const button=stockButton||freightButton||loadButton||approveButton;
 if(!button)return;
 const mappingId=button.dataset.cjRefreshStock||button.dataset.cjRefreshFreight||button.dataset.cjLoadFreight||button.dataset.cjApproveMapping;
 const mapping=cjExistingMappings.find(x=>String(x.id)===String(mappingId));
 if(!mapping)return;
 if(loadButton){await loadCJFreightQuotes(mappingId);return;}
 if(approveButton&&!window.confirm("Approve this exact CJ variant mapping for international fulfilment? Stock and freight must be current for the selected destination."))return;
 button.disabled=true;
 const original=button.textContent;
 button.textContent=stockButton?"Checking stock…":approveButton?"Approving…":"Refreshing freight…";
 try{
  if(approveButton){
   const data=await request("/api/admin/cj/mappings/approve",{method:"POST",body:JSON.stringify({productId:productForm.elements.id.value,mappingId,destinationCountry:cjApprovalDestination.value})});
   Object.assign(mapping,data.mapping||{});
   renderCJExistingMappings(productCache.find(p=>p.id===productForm.elements.id.value));
   cjLinkStatus("Exact CJ variant mapping approved for "+cjApprovalDestination.value+". Each order still requires fresh stock and destination freight checks.");
  }else if(stockButton){
   const data=await request("/api/admin/cj/inventory/refresh",{method:"POST",body:JSON.stringify({productId:productForm.elements.id.value,mappingId})});
   Object.assign(mapping,data.inventory||{});
   renderCJExistingMappings(productCache.find(p=>p.id===productForm.elements.id.value));
   const mappingReviewStatus=mapping.mapping_status==="verified"?"Owner-approved mapping remains verified.":"Mapping remains pending owner review.";
   cjLinkStatus(data.fulfillmentMode==="factory_sourcing"?"Factory stock is available for CJ sourcing. Use the 1–14 day customer delivery window; confirm the exact variant and route when fulfilling. "+mappingReviewStatus:data.supplierAvailable?"Supplier-reported stock is available. "+mappingReviewStatus:"No current supplier stock returned. "+mappingReviewStatus);
  }else{
   const data=await request("/api/admin/cj/shipping-quotes/refresh",{method:"POST",body:JSON.stringify({productId:productForm.elements.id.value,mappingId})});
   await loadCJFreightQuotes(mappingId);
   const fallback=Array.isArray(data.factoryFallbackDestinations)&&data.factoryFallbackDestinations.length
    ?" Factory-origin fallback used for: "+data.factoryFallbackDestinations.join(", ")+"."
    :" Selected warehouse origin used wherever it returned usable routes.";
   cjLinkStatus("Saved "+Number(data.quoteCount||0)+" freight quote(s) for this exact CJ variant."+fallback+" Estimates expire after 24 hours; no supplier order or payment was made.");
  }
 }catch(error){
  const messages={401:"Owner session expired. Sign in again.",409:error.message==="supplier_inventory_refresh_required"?"Refresh supplier stock before approval.":error.message==="fresh_destination_freight_quote_required"?"Refresh freight for the selected destination before approval.":error.message==="supplier_reported_stock_unavailable"?"No supplier-reported stock is available for this mapping.":error.message==="supplier_cost_missing"?"This mapping has no verified supplier cost. Reload CJ variants and create a fresh mapping with variant cost.":error.message==="mapping_id_required"?"Choose one exact CJ variant mapping.":"The mapping is not ready for this operation.",502:"CJ did not return usable data. Previous saved values remain unchanged."};
  const cjReason=error.data?.error&&error.status===502&&error.data.error!=="cj_returned_no_usable_shipping_quotes"?("CJ refresh failed at "+(error.data.stage||"an unreported stage")+": "+error.data.error+(error.data.httpStatus?" (HTTP "+error.data.httpStatus+")":"")+(error.data.cjCode?"; CJ code "+error.data.cjCode:"")+(error.data.cjMessage?"; "+error.data.cjMessage:"")+(error.data.errorMessage?"; detail "+error.data.errorMessage:"")+(error.data.errorCode?"; transport "+error.data.errorCode:"")+(error.data.errorName?"; "+error.data.errorName:"")):error.data?.error==="cj_api_request_failed"?("CJ API request failed during "+(error.data.stage||"unknown stage")+(error.data.httpStatus?" (HTTP "+error.data.httpStatus+")":"")+(error.data.cjCode?"; CJ code "+error.data.cjCode:"")+(error.data.cjMessage?": "+error.data.cjMessage:"")+(error.data.requestId?"; reference "+error.data.requestId:"")):error.data?.cjMessage?("CJ rejected freight calculation"+(error.data.cjCode?" (code "+error.data.cjCode+")":"")+": "+error.data.cjMessage+(error.data.requestId?" Reference: "+error.data.requestId:"")):error.data?.error==="cj_returned_no_usable_shipping_quotes"?("CJ returned "+Number(error.data.responseRowCount||0)+" freight row(s); attempted origins: "+(error.data.attemptedOrigins||[]).map(x=>x.country+" ("+x.source+", stock "+x.stock+")").join(", ")+ "; first-row fields: "+(error.data.responseRowKeys||[]).join(", ")+(error.data.cjResponseMessage?"; CJ: "+error.data.cjResponseMessage:"")+(error.data.cjResponseRequestId?"; reference: "+error.data.cjResponseRequestId:"")):"";
  const approvalFailure=error.data?.error==="cj_mapping_approval_unavailable"?"Mapping approval failed during "+String(error.data.stage||"an unknown stage")+(error.data.diagnosticCode?" (diagnostic "+String(error.data.diagnosticCode)+")":"")+". No mapping change was confirmed.":"";
  const approvalHttpStatus=Number.isInteger(error.status)?String(error.status):"unknown";
  const approvalErrorCode=String(error.data?.error||error.message||"unexpected_response").replace(/[^a-z0-9_-]/gi,"").slice(0,48)||"unexpected_response";
  cjLinkStatus(cjReason||approvalFailure||messages[error.status]||"CJ approval failed (HTTP "+approvalHttpStatus+"; "+approvalErrorCode+"). No mapping change was confirmed; no supplier order or payment was made.",true);
 }finally{button.disabled=false;button.textContent=original;}
});

cjLoadVariantsButton.addEventListener("click",async()=>{
 const identifier=cjLinkIdentifier.value.trim();
 if(!identifier){cjLinkStatus("Enter a CJ product ID or product SKU.",true);return;}
 cjLoadVariantsButton.disabled=true;cjLoadVariantsButton.textContent="Loading…";cjSaveMappingButton.disabled=true;cjLoadedDetail=null;cjLoadedVariants=[];cjExistingMappings=[];
 try{
  // Load the complete CJ variant catalogue first. countryCode filters out variants
  // without stock in that warehouse, which prevents valid products from being mapped.
  const params=new URLSearchParams();
  if(/^\d+$/.test(identifier))params.set("pid",identifier);else params.set("productSku",identifier);
  const data=await request("/api/admin/cj/product?"+params.toString());
  // Keep warehouse selection for the later inventory and freight checks.
  cjLinkOrigin.value=cjLinkCountry.value;
  cjLoadedDetail=data.product||null;
  cjLoadedVariants=Array.isArray(cjLoadedDetail?.variants)?cjLoadedDetail.variants:[];
  const productId=productForm.elements.id.value;
  const existing=await request("/api/admin/cj/mappings?productId="+encodeURIComponent(productId));
  cjExistingMappings=existing.mappings||[];
  cjLinkOrigin.value=cjLinkCountry.value;
  const product=productCache.find(p=>p.id===productId);
  if(!product){cjLinkStatus("Product record is not in the current catalogue cache. Refresh the product list and reopen it.",true);return;}
  renderCJVariantMappings(product);
  renderCJExistingMappings(product);
 }catch(error){
  const messages={401:"Your owner session has expired. Sign in again.",502:"CJ product details could not be loaded.",503:"CJ mapping schema is not available yet. The mapping migration must be applied to the verified Preview database."};
  cjLinkStatus(messages[error.status]||"Could not load CJ variants or existing mappings. Check the database and CJ connection.",true);
 }finally{cjLoadVariantsButton.disabled=false;cjLoadVariantsButton.textContent="Load CJ variants";}
});
cjSaveMappingButton.addEventListener("click",async()=>{
 const productId=productForm.elements.id.value;
 if(!productId||!cjLoadedDetail){cjLinkStatus("Save the NEXSORA product first, then load its CJ variants.",true);return;}
 const selects=[...cjVariantMapRows.querySelectorAll("[data-cj-variant-select]")];
 if(!selects.length||selects.some(s=>!s.value)){cjLinkStatus("Select one CJ variant for every NEXSORA variant.",true);return;}
 const mappings=selects.map(select=>{
  const variant=cjLoadedVariants.find(v=>String(v.vid||v.id||"")===select.value);
  return {
   cjProductId:String(cjLoadedDetail.pid||""),
   cjProductSku:String(cjLoadedDetail.productSku||""),
   cjVariantId:String(variant?.vid||variant?.id||""),
   cjVariantSku:String(variant?.variantSku||variant?.sku||""),
   supplierCostUsdCents:Number.isFinite(Number(variant?.variantSellPrice))&&Number(variant.variantSellPrice)>=0?Math.round(Number(variant.variantSellPrice)*100):null,
   storeVariantId:select.dataset.storeVariant||null,
   warehouseCountry:cjLinkOrigin.value
  };
 });
 if(mappings.some(m=>!m.cjProductId||!m.cjVariantId)){cjLinkStatus("CJ returned incomplete product or variant identifiers. Mapping was not saved.",true);return;}
 cjSaveMappingButton.disabled=true;cjSaveMappingButton.textContent="Saving…";
 try{
  const data=await request("/api/admin/cj/mappings",{method:"POST",body:JSON.stringify({productId,mappings})});
  const existing=await request("/api/admin/cj/mappings?productId="+encodeURIComponent(productId));
  cjExistingMappings=existing.mappings||[];
  const product=productCache.find(p=>p.id===productId);
  if(product){renderCJVariantMappings(product);renderCJExistingMappings(product);}
  cjLinkStatus("Pending CJ mapping saved. Refresh stock and destination freight for each mapped variant before fulfilment.");
 }catch(error){
  const messages={400:"The variant selection is incomplete or does not match the product's variants.",401:"Your owner session has expired. Sign in again.",409:"One or more CJ variants are already mapped to another NEXSORA product.",503:"The CJ mapping migration is not applied to this Preview database yet."};
  cjLinkStatus(messages[error.status]||"Mapping could not be saved. Refresh and retry after checking the database.",true);
  cjSaveMappingButton.disabled=false;
 }finally{cjSaveMappingButton.textContent="Save pending mapping";}
});


const supportList=document.querySelector("#support-thread-list"),supportMessage=document.querySelector("#support-message"),supportThreadEmpty=document.querySelector("#support-thread-empty"),supportThreadContent=document.querySelector("#support-thread-content"),supportMessageList=document.querySelector("#support-message-list"),supportReplyForm=document.querySelector("#support-reply-form");
let selectedSupportThreadId="",supportRequestSequence=0,supportThreadsCache=[];
function showSupportMessage(message,isError=false){supportMessage.textContent=message;supportMessage.hidden=!message;supportMessage.classList.toggle("error",isError);}
function renderSupportThreads(threads){
 supportThreadsCache=threads||[];
 if(!supportThreadsCache.length){supportList.innerHTML='<div class="empty-state"><span>✉</span><h3>No customer messages</h3><p>New website enquiries will appear here.</p></div>';return;}
 supportList.innerHTML=supportThreadsCache.map(t=>'<button type="button" class="support-thread-item '+(t.id===selectedSupportThreadId?"active":"")+'" data-support-thread="'+escapeHtml(t.id)+'"><span class="support-thread-top"><strong>'+escapeHtml(t.customer_name||"Customer")+'</strong><small>'+escapeHtml(t.status)+'</small></span><span class="support-thread-subject">'+escapeHtml(t.subject)+'</span><span class="support-thread-preview">'+escapeHtml(t.last_message||"No message content")+'</span><small>'+escapeHtml(t.customer_email)+' · '+Number(t.message_count||0)+' message(s)</small></button>').join("");
}
async function loadMessages(){
 const sequence=++supportRequestSequence;supportList.innerHTML='<div class="empty-state"><h3>Loading inbox…</h3></div>';
 const params=new URLSearchParams(),q=document.querySelector("#support-search").value.trim(),status=document.querySelector("#support-status").value;
 if(q)params.set("q",q);if(status)params.set("status",status);
 try{const data=await request("/api/admin/support?"+params.toString());if(sequence!==supportRequestSequence)return;renderSupportThreads(data.threads||[]);if(selectedSupportThreadId&&!supportThreadsCache.some(t=>t.id===selectedSupportThreadId)){selectedSupportThreadId="";supportThreadContent.hidden=true;supportThreadEmpty.hidden=false;}if(selectedSupportThreadId)await openSupportThread(selectedSupportThreadId);}
 catch(error){if(sequence!==supportRequestSequence)return;supportList.innerHTML='<div class="empty-state"><h3>Inbox unavailable</h3><p>Could not load customer messages. Check your owner session and database connection.</p></div>';showSupportMessage(error.status===401?"Your owner session has expired. Sign in again.":"Customer inbox could not be loaded.",true);}
}
async function openSupportThread(threadId){
 selectedSupportThreadId=threadId;renderSupportThreads(supportThreadsCache);
 try{
  const data=await request("/api/admin/support?threadId="+encodeURIComponent(threadId)),t=data.thread;if(!t)return;
  supportThreadEmpty.hidden=true;supportThreadContent.hidden=false;document.querySelector("#support-thread-title").textContent=t.subject;document.querySelector("#support-thread-meta").textContent=(t.customer_name||"Customer")+" · "+t.customer_email+" · "+t.source;document.querySelector("#support-thread-status").value=t.status;
  supportMessageList.innerHTML=(data.messages||[]).map(m=>{const outbound=m.direction==="outbound",sent=Boolean(m.sent_at),subject=encodeURIComponent("Re: "+t.subject),body=encodeURIComponent(m.body),gmail="https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent(t.customer_email)+"&su="+subject+"&body="+body,mailto="mailto:"+encodeURIComponent(t.customer_email)+"?subject="+subject+"&body="+body;return '<article class="support-message '+(outbound?"outbound":"inbound")+'"><div class="support-message-heading"><strong>'+(outbound?"NEXSORA reply":"Customer")+'</strong><small>'+(sent?"Sent "+escapeHtml(new Date(m.sent_at).toLocaleString()):outbound?"Saved reply draft":escapeHtml(new Date(m.created_at).toLocaleString()))+'</small></div><p>'+escapeHtml(m.body).replace(/\\n/g,"<br>")+'</p>'+(outbound&&!sent?'<div class="support-message-actions"><a class="secondary" href="'+gmail+'" target="_blank" rel="noopener noreferrer">Open Gmail compose</a><a class="table-action" href="'+mailto+'">Other email app</a><button class="table-action" type="button" data-support-mark-sent="'+escapeHtml(m.id)+'">Mark as sent</button></div>':"")+'</article>';}).join("");
 }catch(error){showSupportMessage("Could not load this message thread.",true);}
}
document.querySelector("#support-search").addEventListener("input",loadMessages);
document.querySelector("#support-status").addEventListener("change",loadMessages);
document.querySelector("#refresh-support").addEventListener("click",loadMessages);
supportList.addEventListener("click",event=>{const item=event.target.closest("[data-support-thread]");if(item)openSupportThread(item.dataset.supportThread);});
document.querySelector("#support-thread-status").addEventListener("change",async event=>{if(!selectedSupportThreadId)return;try{await request("/api/admin/support",{method:"PATCH",body:JSON.stringify({action:"status",threadId:selectedSupportThreadId,status:event.target.value})});showSupportMessage("Message status updated.");await loadMessages();}catch(error){showSupportMessage("Could not update the message status.",true);}});
supportReplyForm.addEventListener("submit",async event=>{event.preventDefault();if(!selectedSupportThreadId)return;const button=document.querySelector("#support-save-reply");button.disabled=true;button.textContent="Saving draft…";try{await request("/api/admin/support",{method:"PATCH",body:JSON.stringify({action:"reply",threadId:selectedSupportThreadId,message:document.querySelector("#support-reply-body").value})});document.querySelector("#support-reply-body").value="";showSupportMessage("Reply draft saved. Open the email draft and send it manually.");await openSupportThread(selectedSupportThreadId);}catch(error){showSupportMessage(error.status===401?"Your owner session has expired. Sign in again.":"Reply draft could not be saved.",true);}finally{button.disabled=false;button.textContent="Save reply draft";}});
supportMessageList.addEventListener("click",async event=>{const button=event.target.closest("[data-support-mark-sent]");if(!button||!selectedSupportThreadId)return;button.disabled=true;try{await request("/api/admin/support",{method:"PATCH",body:JSON.stringify({action:"mark_sent",threadId:selectedSupportThreadId,messageId:button.dataset.supportMarkSent})});showSupportMessage("Reply marked as sent.");await loadMessages();}catch(error){showSupportMessage("Could not mark this reply as sent. Refresh the thread and retry.",true);button.disabled=false;}});
