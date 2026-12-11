// Temporary isolated browser test gateway. Never bind to production or real vaults.
import {bridgeSyncPreview} from '../gateway-bridge.mjs';
const hex=x=>/^[a-f0-9]{64}$/.test(x||'');
function same(a,b){if(!hex(a)||!hex(b))return false;let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const denied=()=>new Response('Not found',{status:404,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {async fetch(req,env){
 if(!same(req.headers.get('x-research-test-access'),env.TEST_ACCESS)||!env.TEST_WEB?.fetch||!env.SYNC_PREVIEW_SERVICE?.fetch)return denied();
 const u=new URL(req.url);if(u.pathname.startsWith('/api/sync-preview/'))return bridgeSyncPreview(req,env);
 if(!['GET','HEAD'].includes(req.method)||u.pathname.startsWith('/api/')||u.pathname.startsWith('/.well-known/'))return denied();
 const h=new Headers(req.headers);for(const n of ['x-research-test-access','authorization','cookie','host','origin','referer','proxy-authorization','x-hub-internal-gateway'])h.delete(n);
 try{const r=await env.TEST_WEB.fetch(new Request(new URL(u.pathname+u.search,'https://research-web.invalid'),{method:req.method,headers:h,redirect:'manual'}));const out=new Headers(r.headers);out.delete('set-cookie');out.set('cache-control','no-store');out.set('x-content-type-options','nosniff');return new Response(r.body,{status:r.status,headers:out})}catch{return new Response('Test web unavailable',{status:503,headers:{'cache-control':'no-store'}})}
}};
