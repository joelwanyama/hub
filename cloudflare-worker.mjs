import app from './.open-next/worker.js';
import routes from './.open-next/hub-shells.json';
import {shellPath} from './cloudflare-shell-policy.mjs';
import {refreshSports,serveSports} from './sports-cache.mjs';
export {DOQueueHandler,DOShardedTagCache,BucketCachePurge} from './.open-next/worker.js';
export default {
 async scheduled(event,env,ctx){ctx.waitUntil(refreshSports(env).catch(e=>console.error("Sports refresh failed",String(e))))},
 async fetch(request,env,ctx){
  // The old Android app can open its own auth URLs in an external browser.
  // Reserve one exact, user-initiated handoff to the fixed Hub download page.
  const handoff=new URL(request.url);
  if(request.method==='GET' && handoff.pathname==='/api/youtube/auth' && handoff.searchParams.get('profile')==='hub-legacy-update-download-2026' && /^[A-Za-z0-9_-]{43}$/.test(handoff.searchParams.get('android_challenge')||'')){
   return Response.redirect(new URL('/android/get-update.html',handoff.origin).toString(),302);
  }
  const path=shellPath(request,routes);
  if(path){
   const url=new URL(request.url);url.pathname=path;url.search='';
   const asset=await env.ASSETS.fetch(new Request(url,{method:'GET'}));
   if(asset.ok){const h=new Headers(asset.headers);h.set('Content-Type','text/html; charset=utf-8');h.set('Cache-Control','no-cache');h.set('Vary','rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch');h.set('X-Hub-Shell','static');return new Response(asset.body,{status:200,headers:h});}
  }
  const url=new URL(request.url);
  if(url.pathname==='/api/sports'){if(request.method==='GET')return serveSports(env,ctx);if(request.method==='HEAD'){const r=await serveSports(env,ctx);return new Response(null,{status:r.status,headers:r.headers})}return new Response(null,{status:405,headers:{Allow:'GET, HEAD'}})}
  return app.fetch(request,env,ctx);
 }
};
