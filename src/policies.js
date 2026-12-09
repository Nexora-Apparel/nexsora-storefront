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
  list.innerHTML=policies.map(policy=>'<article class="policy-item"><h2>'+escapeHtml(policy.title)+'</h2><div class="policy-copy">'+escapeHtml(policy.body)+'</div><p class="policy-updated">Last updated '+new Date(policy.updated_at).toLocaleDateString()+'</p></article>').join("");
 }catch{
  list.innerHTML='<p class="policy-empty">Store information is temporarily unavailable. Please try again later or contact NEXSORA through the website support link.</p>';
 }
})();
