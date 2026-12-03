const host="sailingworkation.com";
const inventory={"de":[{"id":"01","price":2025,"label":"01 · Karibikstart & Bermuda"},{"id":"02","price":3060,"label":"02 · Atlantiküberquerung Ost & Azoren"},{"id":"03","price":1365,"label":"03 · Azoren bis zur Algarve"},{"id":"04","price":1750,"label":"04 · Algarve, Andalusien & Balearen"},{"id":"05","price":1890,"label":"05 · Mallorca, Menorca & Sardinien"},{"id":"06","price":1960,"label":"06 · Sardinien & Siziliens Inselwelten"},{"id":"07","price":1960,"label":"07 · Süditalien, Albanien & Korfu"},{"id":"08","price":2030,"label":"08 · Ionische Inseln & Slow Sailing"},{"id":"09","price":2030,"label":"09 · Ionisches Meer & Peloponnes"},{"id":"10","price":1960,"label":"10 · Peloponnes, Gozo & Malta"},{"id":"11","price":1890,"label":"11 · Malta, Sizilien & Mallorca"},{"id":"12","price":1955,"label":"12 · Balearen, Gibraltar & Kanaren"},{"id":"13","price":1200,"label":"13 · Kanaren & Kap Verde"},{"id":"14","price":2565,"label":"14 · Atlantiküberquerung West"},{"id":"15","price":4060,"label":"15 · BVI Weihnachten & Silvester"}],"en":[{"id":"01","price":2025,"label":"01 · Caribbean Start & Bermuda"},{"id":"02","price":3060,"label":"02 · Eastbound Atlantic & Azores"},{"id":"03","price":1365,"label":"03 · Azores to the Algarve"},{"id":"04","price":1750,"label":"04 · Algarve, Andalusia & Balearics"},{"id":"05","price":1890,"label":"05 · Mallorca, Menorca & Sardinia"},{"id":"06","price":1960,"label":"06 · Sardinia & Sicily's Islands"},{"id":"07","price":1960,"label":"07 · Southern Italy, Albania & Corfu"},{"id":"08","price":2030,"label":"08 · Ionian Islands & Slow Sailing"},{"id":"09","price":2030,"label":"09 · Ionian Sea & Peloponnese"},{"id":"10","price":1960,"label":"10 · Peloponnese, Gozo & Malta"},{"id":"11","price":1890,"label":"11 · Malta, Sicily & Mallorca"},{"id":"12","price":1955,"label":"12 · Balearics, Gibraltar & Canaries"},{"id":"13","price":1200,"label":"13 · Canaries & Cape Verde"},{"id":"14","price":2565,"label":"14 · Westbound Atlantic Crossing"},{"id":"15","price":4060,"label":"15 · BVI Christmas & New Year"}]};
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"}});
const fail=(error,status)=>json({success:false,error},status);
export default {
 async fetch(request,env){
  const u=new URL(request.url);
  if(u.pathname==="/api/inquiry-status"){
   if(u.hostname!==host)return fail("host",404);
   if(request.method!=="GET")return fail("method",405);
   return json({ready:Boolean(env.TURNSTILE_SECRET_KEY&&env.EMAIL)});
  }
  if(u.pathname==="/api/inquiry-test")return new Response(null,{status:410});
  if(u.pathname!=="/api/inquiry")return env.ASSETS.fetch(request);
  if(u.hostname!==host)return fail("host",404);
  if(request.method!=="POST")return fail("method",405);
  if(request.headers.get("Origin")!=="https://"+host)return fail("origin",403);
  if(!env.TURNSTILE_SECRET_KEY||!env.EMAIL)return fail("not_configured",503);
  if(!request.headers.get("Content-Type")?.startsWith("application/x-www-form-urlencoded"))return fail("content_type",415);
  try{
   const reader=request.body.getReader();let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>24576){await reader.cancel();return fail("size",413);}chunks.push(value);}
   const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
   const p=new URLSearchParams(new TextDecoder().decode(bytes));const get=k=>(p.get(k)||"").trim();
   const en=get("language")==="en";const lang=en?"en":"de";const name=get("Name"),email=get("email"),phone=get(en?"Phone / WhatsApp":"Telefon / WhatsApp"),guests=get(en?"Guests":"Personen"),cabin=get(en?"Cabin preference":"Kabinenwunsch"),message=get(en?"Message":"Nachricht"),privacy=get(en?"Privacy policy acknowledged":"Datenschutzerklärung gelesen"),early=get(en?"Early access":"Early-Access")==="Ja";
   const ids=get("trip_ids").split(",");const trips=inventory[lang].filter(t=>ids.includes(t.id));
   if(get("_honey")||[name,email,phone,message].some(x=>/(?:tourist-group|touristferry)\.com\b/i.test(x)))return fail("spam",400);
   if(!name||name.length>150||email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||phone.length>80||message.length>5000||cabin.length>150||!["1","2","3-4","5-6"].includes(guests)||privacy!==(en?"Yes":"Ja")||!trips.length||trips.length!==ids.length)return fail("validation",400);
   const token=get("cf-turnstile-response");if(!token||token.length>2048)return fail("missing_token",400);
   const verification=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",body:new URLSearchParams({secret:env.TURNSTILE_SECRET_KEY,response:token}),signal:AbortSignal.timeout(10000)});
   const v=await verification.json();
   if(!verification.ok||v.success!==true||v.hostname!==host||v.action!=="inquiry")return fail("turnstile",403);
   const fare=get(en?"Indicative fare":"Preisindikation").slice(0,250);
   const body=["Sailing Workation – neue unverbindliche Törnanfrage","Sprache: "+lang,"Name: "+name,"E-Mail: "+email,"Telefon / WhatsApp: "+(phone||"–"),"Personen: "+guests,"Kabinenwunsch: "+(cabin||"–"),"Ausgewählte Etappen:",...trips.map(t=>t.label+" | "+t.price+" EUR Basispreis p.P."),"Preisindikation (unverbindliche Formularberechnung): "+fare,"Format: Workation","Early-Access: "+(early?"Ja":"Nein"),"Datenschutzerklärung gelesen: Ja","Nachricht:",message||"–"].join("\n");
   const sent=await env.EMAIL.send({from:"anfrage@mail.sailingworkation.com",to:"booking@sailingworkation.com",replyTo:email,subject:"Sailing Workation – neue Törnanfrage",text:body});
   return json({success:true,messageId:sent.messageId});
  }catch(e){return fail("send_or_verification_failed",502);}
 }
};
