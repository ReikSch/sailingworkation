export default {
 async fetch(request,env){
  const u=new URL(request.url);
  if(u.pathname==="/api/inquiry-status"){
   if(u.hostname!=="sailingworkation.com")return new Response(null,{status:404});
   if(request.method!=="GET")return new Response(null,{status:405,headers:{Allow:"GET"}});
   return Response.json({ready:Boolean(env.TURNSTILE_SECRET_KEY),emailReady:Boolean(env.EMAIL)},{headers:{"Cache-Control":"no-store"}});
  }
  return env.ASSETS.fetch(request);
 }
};
