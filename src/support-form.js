const form=document.querySelector("#support-form");
if(form){
 const button=document.querySelector("#support-submit"),status=document.querySelector("#support-form-status");
 form.addEventListener("submit",async event=>{
  event.preventDefault();status.textContent="";button.disabled=true;button.textContent="Sending…";
  const values=new FormData(form),payload={name:values.get("name"),email:values.get("email"),subject:values.get("subject"),message:values.get("message"),website:values.get("website")};
  try{
   const response=await fetch("/api/support-messages",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
   if(!response.ok){const messages={400:"Check the details and message length, then try again.",403:"Reload the page and submit the form again.",429:"Too many messages were sent recently. Try again later."};throw new Error(messages[response.status]||"Your message could not be sent. Email hello@shopnexsora.store instead.");}
   form.reset();status.textContent="Your message has been received. Our support team will review it and reply by email.";
  }catch(error){status.textContent=error.message||"Your message could not be sent. Email hello@shopnexsora.store instead.";}
  finally{button.disabled=false;button.textContent="Send message";}
 });
}
