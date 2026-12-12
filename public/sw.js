const OFFLINE_CACHE='hub-offline-v4';
const ASSET_CACHE='hub-assets-v3';
const OFFLINE_URL='/offline.html';
self.addEventListener('install',event=>event.waitUntil((async()=>{const response=await fetch(OFFLINE_URL);if(!response.ok)throw new Error('Offline page unavailable');const clean=new Response(await response.blob(),{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}});const cache=await caches.open(OFFLINE_CACHE);await cache.put(OFFLINE_URL,clean);await self.skipWaiting()})()));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('hub-')&&![OFFLINE_CACHE,ASSET_CACHE].includes(k)).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
async function trim(cache,max){const keys=await cache.keys();await Promise.all(keys.slice(0,Math.max(0,keys.length-max)).map(k=>cache.delete(k)))}
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);if(req.method!=='GET'||url.origin!==self.location.origin)return;
 if(req.mode==='navigate'&&!url.pathname.startsWith('/api/')){event.respondWith(fetch(req).catch(async()=>await caches.match(OFFLINE_URL)||Response.error()));return}
 if(url.pathname.startsWith('/_next/static/')){event.respondWith((async()=>{const c=await caches.open(ASSET_CACHE),hit=await c.match(req);if(hit)return hit;const res=await fetch(req);if(res.ok){await c.put(req,res.clone());await trim(c,100)}return res})());return}
 // Live listings, catalogues, search and account data always use the network.
 // Never serve stale discovery results or cache private/API responses here.
});

// Every received push produces a visible notification, including invalid payloads.
self.addEventListener('push',event=>{event.waitUntil((async()=>{let data={};try{data=event.data?.json()||{}}catch{}const title=typeof data.title==='string'?data.title.slice(0,100):'Hub update';const body=typeof data.body==='string'?data.body.slice(0,200):'Open Hub to see your updates.';const url=['/matches','/my-list','/settings'].includes(data.url)?data.url:'/';await self.registration.showNotification(title,{body,icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',data:{url}})})())});
self.addEventListener('notificationclick',event=>{event.notification.close();event.waitUntil((async()=>{const path=event.notification.data?.url||'/';const target=new URL(path,self.location.origin);if(target.origin!==self.location.origin)return;const clientsList=await self.clients.matchAll({type:'window',includeUncontrolled:true});const existing=clientsList.find(c=>new URL(c.url).origin===target.origin);if(existing){await existing.navigate(target.href);return existing.focus()}return self.clients.openWindow(target.href)})())});
