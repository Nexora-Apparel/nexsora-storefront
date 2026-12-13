const list=document.querySelector("#policy-list");
const year=document.querySelector("#year");
if(year)year.textContent=String(new Date().getFullYear());
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
(async()=>{
 try{
  const response=await fetch("/api/policies",{headers:{Accept:"application/json"}});
  if(!response.ok)throw new Error("policy_unavailable");
  const data=await response.json();
  const policies=data.policies||[];
  if(!policies.length){
   list.innerHTML='<p class="policy-empty">Store policies are being prepared. Contact NEXSORA through the WhatsApp support link on the website for current enquiries.</p>';
   return;
  }
  const sectionId=title=>{
   const value=String(title||"").toLowerCase();
   if(value.includes("shipping")||value.includes("delivery"))return "shipping";
   if(value.includes("return")||value.includes("refund"))return "returns";
   if(value.includes("privacy"))return "privacy";
   if(value.includes("terms"))return "terms";
   if(value.includes("contact")||value.includes("support"))return "contact";
   return "policy-"+value.replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
  };
  list.innerHTML=policies.map(policy=>'<article class="policy-item" id="'+sectionId(policy.title)+'"><h2>'+escapeHtml(policy.title)+'</h2><div class="policy-copy">'+escapeHtml(policy.body)+'</div><p class="policy-updated">Last updated '+new Date(policy.updated_at).toLocaleDateString()+'</p></article>').join("");
  if(location.hash){const target=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(target)target.scrollIntoView({block:"start"});}
 }catch{
  list.innerHTML='<p class="policy-empty">Store information is temporarily unavailable. Please try again later or contact NEXSORA through the website support link.</p>';
 }
})();
