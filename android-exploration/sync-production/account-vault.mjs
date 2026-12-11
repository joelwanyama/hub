// Server-side account/vault scoping primitive; NOT a public worker endpoint.
// Invoke only after verifying an active server-side identity session and enforcing
// rate, origin/CSRF and quotas at the gateway. Never trust a client-supplied subject.
const hex64=/^[a-f0-9]{64}$/;
const sameOrigin=(origin)=>{try{const u=new URL(origin);return u.protocol==='https:'&&u.origin===origin}catch{return false}};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const denied=()=>reply(404,{error:'Not found'}),unavailable=()=>reply(503,{error:'Unavailable'});
export async function scopedVaultId(secret,subject,routing){
 if(!hex64.test(secret||'')||typeof subject!=='string'||!/^[0-9]{1,255}$/.test(subject)||!hex64.test(routing||''))throw Error('Invalid account scoping configuration.');
 const raw=Uint8Array.from(secret.match(/../g),x=>parseInt(x,16)),key=await crypto.subtle.importKey('raw',raw,{name:'HMAC',hash:'SHA-256'},false,['sign']);const bytes=await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`hub-account-vault-v1\nhttps://accounts.google.com\n${subject}\n${routing}`));return Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
}
export async function routeAccountVault(req,env,verifiedSubject){
 if(!sameOrigin(env.ACCOUNT_ORIGIN)||!hex64.test(env.ACCOUNT_SCOPING_SECRET||'')||typeof verifiedSubject!=='string'||!/^[0-9]{1,255}$/.test(verifiedSubject)||!env.ACCOUNT_VAULT?.get||!env.ACCOUNT_VAULT?.idFromName)return denied();
 const u=new URL(req.url),match=/^\/api\/account-sync\/v1\/([a-f0-9]{64})(\/backups(?:\/[a-f0-9]{32})?)?$/.exec(u.pathname),origin=req.headers.get('origin'),auth=req.headers.get('authorization');
 if(u.origin!==env.ACCOUNT_ORIGIN||u.search||!match||!['GET','PUT','DELETE'].includes(req.method)||!/^Bearer [a-f0-9]{64}$/.test(auth||'')||(origin!==null&&origin!==u.origin)||(req.method!=='GET'&&origin!==u.origin))return denied();
 if(match[2]&&req.method!=='GET')return denied();const revision=req.headers.get('if-match');if(req.method==='DELETE'&&!/^[a-f0-9]{32}$/.test(revision||''))return denied();if(req.method==='PUT'&&req.headers.get('content-type')!=='application/json')return denied();
 const h=new Headers({authorization:auth});if(req.method==='PUT')h.set('content-type','application/json');if(req.method==='DELETE')h.set('if-match',revision);
 const init={method:req.method,headers:h,redirect:'manual'};if(req.method==='PUT'){init.body=req.body;init.duplex='half'}
 try{const id=await scopedVaultId(env.ACCOUNT_SCOPING_SECRET,verifiedSubject,match[1]),stub=env.ACCOUNT_VAULT.get(env.ACCOUNT_VAULT.idFromName(id)),r=await stub.fetch(new Request('https://account-vault.internal'+(match[2]||'/'),init));if(req.method==='GET'&&!match[2]&&r.status===404)return reply(200,{missing:true});return new Response(r.body,{status:r.status,headers:{'cache-control':'no-store','content-type':'application/json','x-content-type-options':'nosniff'}})}catch{return unavailable()}
}
