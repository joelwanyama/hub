import app from './.open-next/worker.js';
import routes from './.open-next/hub-shells.json';
import {shellPath} from './cloudflare-shell-policy.mjs';
export {DOQueueHandler,DOShardedTagCache,BucketCachePurge} from './.open-next/worker.js';
export default {
 async fetch(request,env,ctx){
  const path=shellPath(request,routes);
  if(path){
   const url=new URL(request.url);url.pathname=path;url.search='';
   const asset=await env.ASSETS.fetch(new Request(url,{method:'GET'}));
   if(asset.ok){const h=new Headers(asset.headers);h.set('Content-Type','text/html; charset=utf-8');h.set('Cache-Control','no-cache');h.set('Vary','rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch');h.set('X-Hub-Shell','static');return new Response(asset.body,{status:200,headers:h});}
  }
  return app.fetch(request,env,ctx);
 }
};
