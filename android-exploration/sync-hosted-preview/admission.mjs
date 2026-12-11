// Experimental service-binding admission layer. Not connected to the public preview.
// A shared invitation is a test-environment gate, NOT user identity or production auth.
const HEX64=/^[a-f0-9]{64}$/;
const blocked=()=>new Response(JSON.stringify({error:'Sync preview access denied'}),{status:403,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const unavailable=()=>new Response(JSON.stringify({error:'Sync preview unavailable'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function configuration(env){
 if(env.SYNC_PREVIEW_MODE!=='invitation-v1'||!HEX64.test(env.SYNC_PREVIEW_INVITE||'')||typeof env.SYNC_PREVIEW_ORIGIN!=='string'||!env.SYNC_PREVIEW_VAULT?.fetch||!env.SYNC_PREVIEW_BUDGET?.fetch)return null;
 let origin;try{const u=new URL(env.SYNC_PREVIEW_ORIGIN);if(u.origin!==env.SYNC_PREVIEW_ORIGIN||!(u.protocol==='https:'||(u.protocol==='http:'&&u.hostname==='localhost')))return null;origin=u.origin}catch{return null}
 const accounts=(env.SYNC_PREVIEW_ACCOUNTS||'').split(',');if(!accounts.length||accounts.length>16||accounts.some(x=>!HEX64.test(x))||new Set(accounts).size!==accounts.length)return null;
 return {origin,accounts,invite:env.SYNC_PREVIEW_INVITE};
}
export async function admitSyncPreview(req,env){
 const c=configuration(env);if(!c)return blocked();
 const u=new URL(req.url),match=/^\/api\/sync-preview\/([a-f0-9]{64})$/.exec(u.pathname);
 if(u.origin!==c.origin||u.search||!match||!['GET','PUT','DELETE'].includes(req.method)||!c.accounts.includes(match[1]))return blocked();
 const invite=req.headers.get('x-hub-sync-invitation')||'',auth=req.headers.get('authorization')||'';
 if(!HEX64.test(invite)||!same(invite,c.invite)||!/^Bearer [a-f0-9]{64}$/.test(auth))return blocked();
 const origin=req.headers.get('origin');if(origin!==null&&origin!==c.origin)return blocked();
 // Browsers send Origin on writes; require it even for non-browser clients.
 if(req.method!=='GET'&&origin!==c.origin)return blocked();
 if(req.method==='PUT'&&req.headers.get('content-type')!=='application/json')return blocked();
 const expected=req.headers.get('if-match');if(req.method==='DELETE'&&(!expected||!/^[a-f0-9]{32}$/.test(expected)))return blocked();
 // One isolated global budget protects against an invited client generating unbounded traffic.
 // Anonymous edge abuse still needs platform-level controls; fail closed on budget failure.
 try{const budget=await env.SYNC_PREVIEW_BUDGET.fetch(new Request('https://sync-budget.invalid/',{method:'POST',headers:{'x-sync-method':req.method}}));if(budget.status===429)return new Response(JSON.stringify({error:'Rate limited'}),{status:429,headers:{'content-type':'application/json','cache-control':'no-store'}});if(budget.status!==204)return unavailable()}catch{return unavailable()}
 // Reconstruct the request from a strict allowlist; no cookies, invitation, or user headers reach storage.
 const h=new Headers({authorization:auth,origin:c.origin});if(req.method==='PUT')h.set('content-type','application/json');if(req.method==='DELETE')h.set('if-match',expected);
 const init={method:req.method,headers:h,redirect:'manual'};if(req.method==='PUT'){init.body=req.body;init.duplex='half'}
 try{
  const response=await env.SYNC_PREVIEW_VAULT.fetch(new Request(`https://sync-vault.invalid/v1/vault/${match[1]}`,init));
  // Only an admitted, routed vault lookup can declare absence. A gateway 404 must not.
  // The underlying vault deliberately hides wrong verifier and missing vault alike.
  if(req.method==='GET'&&response.status===404)return new Response(JSON.stringify({missing:true}),{status:200,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
  const out=new Headers({'cache-control':'no-store','x-content-type-options':'nosniff','content-type':'application/json'});
  return new Response(response.body,{status:response.status,headers:out});
 }catch{return unavailable()}
}
