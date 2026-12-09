const authScreen=document.querySelector("#auth-screen"),adminShell=document.querySelector("#admin-shell"),loginForm=document.querySelector("#login-form"),setupForm=document.querySelector("#setup-form"),authError=document.querySelector("#auth-error"),setupError=document.querySelector("#setup-error"),signoutButton=document.querySelector("#signout-button"),ownerEmail=document.querySelector("#owner-email"),loginButton=loginForm.querySelector("button[type=submit]"),setupButton=setupForm.querySelector("button[type=submit]");
const links=[...document.querySelectorAll("[data-view]")],views=[...document.querySelectorAll(".view")],title=document.querySelector("#page-title");
const titles={overview:"Store overview",products:"Products",reviews:"Reviews & ratings",messages:"Customer messages",trust:"Trust centre",settings:"Store settings"};
function showView(name){if(!titles[name])return;views.forEach(v=>v.classList.toggle("active",v.id==="view-"+name));links.forEach(a=>a.classList.toggle("active",a.dataset.view===name));title.textContent=titles[name];if(name==="products")loadProducts();}
function showLogin(message){adminShell.hidden=true;authScreen.hidden=false;loginForm.hidden=false;setupForm.hidden=true;authError.textContent=message||"";authError.hidden=!message;}
function showSetup(message){adminShell.hidden=true;authScreen.hidden=false;loginForm.hidden=true;setupForm.hidden=false;setupError.textContent=message||"";setupError.hidden=!message;}
function showAdmin(admin){authScreen.hidden=true;adminShell.hidden=false;ownerEmail.textContent=admin.email;showView(location.hash.slice(1)||"overview");}
async function request(path,options){const response=await fetch(path,Object.assign({credentials:"same-origin"},options||{},{headers:Object.assign({"Content-Type":"application/json"},(options&&options.headers)||{})}));let data={};try{data=await response.json();}catch{}if(!response.ok){const e=new Error(data.error||"request_failed");e.status=response.status;throw e;}return data;}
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
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function showProductMessage(message,isError=false){productMessage.textContent=message;productMessage.hidden=!message;productMessage.classList.toggle("error",isError);}
function productPayload(form){const data=new FormData(form);return {
 name:data.get("name"),slug:data.get("slug"),description:data.get("description"),category:data.get("category"),
 price:data.get("price"),compareAt:data.get("compareAt"),stockStatus:data.get("stockStatus"),
 publishStatus:data.get("publishStatus"),supplierReference:data.get("supplierReference"),supplierCost:data.get("supplierCost"),
 featured:data.has("featured"),supplierVerified:data.has("supplierVerified"),shippingVerified:data.has("shippingVerified"),
 imageRightsVerified:data.has("imageRightsVerified")
};}
async function loadProducts(){
 const sequence=++productRequestSequence;
 productRows.innerHTML='<tr><td colspan="6">Loading catalogue…</td></tr>';
 const params=new URLSearchParams();
 const q=document.querySelector("#product-search").value.trim();
 const category=document.querySelector("#product-category").value;
 const status=document.querySelector("#product-status").value;
 if(q)params.set("q",q);if(category)params.set("category",category);if(status)params.set("status",status);
 try{
  const data=await request("/api/admin/products"+(params.size?"?"+params.toString():""));
  if(sequence!==productRequestSequence)return;
  productCache=data.products||[];
  if(!productCache.length){productRows.innerHTML='<tr><td colspan="6" class="table-empty">No products found. Add a product record to begin.</td></tr>';return;}
  productRows.innerHTML=productCache.map(p=>'<tr><td><strong>'+escapeHtml(p.name)+'</strong><small>'+escapeHtml(p.slug)+'</small></td><td>'+escapeHtml(p.category)+'</td><td>'+usd.format(p.price_usd_cents/100)+'</td><td>'+escapeHtml(p.stock_status)+'</td><td><span class="status-pill '+escapeHtml(p.publish_status)+'">'+escapeHtml(p.publish_status)+'</span></td><td><button class="table-action" type="button" data-edit-product="'+escapeHtml(p.id)+'">Edit</button>'+(p.publish_status!=="archived"?' <button class="table-action danger" type="button" data-archive-product="'+escapeHtml(p.id)+'">Archive</button>':'')+'</td></tr>').join("");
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
 form.supplierVerified.checked=Boolean(product?.supplier_verified_at);
 form.shippingVerified.checked=Boolean(product?.shipping_verified_at);
 form.imageRightsVerified.checked=Boolean(product?.image_rights_verified_at);
 document.querySelector("#product-form-title").textContent=product?"Edit product":"Add product";
 productForm.hidden=false;productForm.scrollIntoView({behavior:"smooth",block:"start"});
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
productForm.addEventListener("submit",async event=>{
 event.preventDefault();productFormError.hidden=true;saveProductButton.disabled=true;saveProductButton.textContent="Saving…";
 const payload=productPayload(productForm),id=productForm.elements.id.value;
 try{
  const data=await request(id?"/api/admin/products/"+encodeURIComponent(id):"/api/admin/products",{method:id?"PATCH":"POST",body:JSON.stringify(payload)});
  closeProductEditor();showProductMessage(id?"Product updated.":"Product created.");await loadProducts();
 }catch(error){
  const messages={400:"Check the product fields and verification checks. Product publication also requires an image; image management is the next module.",409:"That product URL slug is already in use. Change the slug and save again.",401:"Your owner session has expired. Sign in again."};
  productFormError.textContent=messages[error.status]||"The product could not be saved. Check the fields and database connection.";productFormError.hidden=false;
 }finally{saveProductButton.disabled=false;saveProductButton.textContent="Save product";}
});
