// Temporary synthetic-only verifier. Never forwards arbitrary payloads or access to real vaults.
const hex=x=>/^[a-f0-9]{64}$/.test(x||'');
function equal(a,b){if(!hex(a)||!hex(b))return false;let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const json=(v,status)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const envelope=JSON.stringify({format:'hub-encrypted-transfer',version:1,cipher:'AES-256-GCM',data:'public-synthetic-fixture-not-user-data'});
export default {async fetch(req,env){
 const u=new URL(req.url),auth=req.headers.get('authorization')||'',action=/^\/fixture\/(read|create|update|delete)$/.exec(u.pathname)?.[1];
 if(req.method!=='POST'||!action||u.search||!equal(auth.startsWith('Bearer ')?auth.slice(7):'',env.PROBE_TOKEN)||!env.FIXTURE_VAULT?.fetch)return json({error:'Not found'},404);
 const rev=req.headers.get('x-fixture-revision');if((action==='update'||action==='delete')&&!/^[a-f0-9]{32}$/.test(rev||''))return json({error:'Invalid revision'},400);
 const method=action==='read'?'GET':action==='delete'?'DELETE':'PUT';const h=new Headers({authorization:`Bearer ${'e'.repeat(64)}`,'x-hub-sync-invitation':'c'.repeat(64),'x-hub-internal-gateway':'d'.repeat(64),origin:'https://preview.invalid'});const opts={method,headers:h};
 if(method==='PUT'){h.set('content-type','application/json');opts.body=JSON.stringify({expectedRevision:action==='create'?null:rev,encrypted:envelope})}if(method==='DELETE')h.set('if-match',rev);
 try{const r=await env.FIXTURE_VAULT.fetch(new Request(`https://preview.invalid/api/sync-preview/${'a'.repeat(64)}`,opts));const v=await r.json();return json({status:r.status,...(r.ok?{data:v}:{})},200)}catch{return json({error:'Fixture unavailable'},503)}
}};
