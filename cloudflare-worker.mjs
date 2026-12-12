import app from './.open-next/worker.js';
import routes from './.open-next/hub-shells.json';
import {shellPath} from './cloudflare-shell-policy.mjs';
export {DOQueueHandler,DOShardedTagCache,BucketCachePurge} from './.open-next/worker.js';
export default {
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
  // Sports fixtures are public and identical for all viewers. Cache successful
  // responses briefly per edge location to avoid repeatedly parsing the source.
  const url=new URL(request.url);
  const sports=request.method==='GET'&&url.pathname==='/api/sports'&&!url.search&&!request.headers.has('authorization');
  if(sports){
   const key=new Request(url.origin+'/api/sports',{method:'GET'});
   try{
    const cached=await caches.default.match(key);if(cached)return cached;
    const response=await app.fetch(request,env,ctx);
    if(response.ok&&!response.headers.has('set-cookie')&&/\bpublic\b/i.test(response.headers.get('cache-control')||'')){
     const headers=new Headers(response.headers);headers.set('Cache-Control','public, max-age=45');
     ctx.waitUntil(caches.default.put(key,new Response(response.clone().body,{status:response.status,headers})).catch(()=>{}));
    }
    return response;
   }catch{/* Cache access must never break the source request. */}
  }
  return app.fetch(request,env,ctx);
 }
};
