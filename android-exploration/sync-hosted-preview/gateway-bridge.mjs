// Optional exact-path bridge for a future isolated gateway; currently NOT wired into one.
const hex=/^[a-f0-9]{64}$/;
const unavailable=()=>new Response(JSON.stringify({error:'Sync preview unavailable'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
export async function bridgeSyncPreview(req,env){
 if(!hex.test(env.SYNC_PREVIEW_GATEWAY_SECRET||'')||!env.SYNC_PREVIEW_SERVICE?.fetch)return unavailable();
 const u=new URL(req.url);if(!/^\/api\/sync-preview\/[a-f0-9]{64}$/.test(u.pathname)||u.search||!['GET','PUT','DELETE'].includes(req.method))return new Response(null,{status:404,headers:{'cache-control':'no-store'}});
 // Never trust a client-supplied internal credential or forward cookies and extra headers.
 const h=new Headers({'x-hub-internal-gateway':env.SYNC_PREVIEW_GATEWAY_SECRET});
 for(const name of ['authorization','x-hub-sync-invitation','origin','content-type','if-match']){const v=req.headers.get(name);if(v!==null)h.set(name,v)}
 const init={method:req.method,headers:h,redirect:'manual'};if(req.method==='PUT'){init.body=req.body;init.duplex='half'}
 try{const r=await env.SYNC_PREVIEW_SERVICE.fetch(new Request(req.url,init));return new Response(r.body,{status:r.status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}})}catch{return unavailable()}
}
