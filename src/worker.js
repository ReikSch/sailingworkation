const host="sailingworkation.com";
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
export default {
 async fetch(request,env){
  const u=new URL(request.url);
  if(u.pathname==="/api/inquiry-status"){
   if(request.method!=="GET")return json({success:false},405);
   if(u.hostname!==host)return json({success:false},404);
   return json({ready:Boolean(env.TURNSTILE_SECRET_KEY && env.EMAIL)});
  }
  if(u.pathname==="/api/inquiry-test"){
   if(u.hostname!==host)return json({success:false},404);
   if(request.method==="GET")return new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Versandtest</title><script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script><body style="font:18px system-ui;max-width:640px;margin:40px auto;padding:20px"><h1>Sailing Workation – Versandtest</h1><p>Sendet eine gekennzeichnete Testmail an das Booking-Postfach. Keine Buchungsanfrage, kein Analytics-Lead.</p><form method="post" action="/api/inquiry-test"><div class="cf-turnstile" data-sitekey="0x4AAAAAAGd6VTSLbOy-4G7e" data-action="inquiry_test"></div><button type="submit">Testmail senden</button></form></body></html>`,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; script-src https://challenges.cloudflare.com; frame-src https://challenges.cloudflare.com; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}});
   if(request.method!=="POST")return json({success:false},405);
   if(request.headers.get("Origin")!=="https://"+host)return json({success:false,error:"origin"},403);
   if(!env.TURNSTILE_SECRET_KEY||!env.EMAIL)return json({success:false,error:"not_configured"},503);
   if(!request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded"))return json({success:false,error:"content_type"},415);
   try{
    const reader=request.body.getReader();let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();return json({success:false,error:"size"},413);}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
    const token=new URLSearchParams(new TextDecoder().decode(bytes)).get("cf-turnstile-response");
    if(!token||token.length>2048)return json({success:false,error:"missing_token"},400);
    const verification=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(10000)});
    const v=await verification.json();
    if(!verification.ok||v.success!==true||v.hostname!==host||v.action!=="inquiry_test")return json({success:false,error:"turnstile"},403);
    const sent=await env.EMAIL.send({from:"anfrage@mail.sailingworkation.com",to:"booking@sailingworkation.com",subject:"TEST – Sailing Workation Cloudflare Versand",text:"Dies ist eine technische Testmail. Turnstile wurde serverseitig erfolgreich geprüft. Keine Buchungsanfrage."});
    return json({success:true,messageId:sent.messageId});
   }catch(e){return json({success:false,error:"send_or_verification_failed",code:typeof e.code==="string"&&/^E_[A-Z_]+$/.test(e.code)?e.code:undefined},502);}
  }
  return env.ASSETS.fetch(request);
 }
};
