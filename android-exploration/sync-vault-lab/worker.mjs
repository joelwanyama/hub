// EXPERIMENT: run locally only. No public deployment, production auth, abuse protection or audit.
// The Worker sees a derived bearer verifier and ciphertext, never the raw recovery key.
const MAX=1_600_000;
const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json'}});
const validAuth=req=>/^Bearer [0-9a-f]{64}$/.test(req.headers.get('Authorization')||'');
const hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
async function fingerprint(req){return hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(req.headers.get('Authorization').slice(7))))}
function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let diff=0;for(let i=0;i<a.length;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0}
async function readBounded(req){if(Number(req.headers.get('Content-Length')||0)>MAX)throw Error('too large');const reader=req.body?.getReader();if(!reader)throw Error('missing body');let n=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>MAX){await reader.cancel();throw Error('too large')}chunks.push(value)}const buf=new Uint8Array(n);let at=0;for(const c of chunks){buf.set(c,at);at+=c.length}return new TextDecoder('utf-8',{fatal:true}).decode(buf)}
function revision(){const data=crypto.getRandomValues(new Uint8Array(16));return hex(data)}
export class SyncVault {
 constructor(state){this.state=state}
 async fetch(req){
  if(!validAuth(req))return json({error:'Not found'},404);const hash=await fingerprint(req);
  if(req.method==='GET'){
   const v=await this.state.storage.get('vault');if(!v||!same(v.auth,hash))return json({error:'Not found'},404);return json({revision:v.revision,epoch:v.epoch,sequence:v.sequence,encrypted:v.encrypted,history:v.history||[]});
  }
  if(req.method==='PUT'){
   if(req.headers.get('Content-Type')!=='application/json')return json({error:'Invalid request'},400);let payload;try{payload=JSON.parse(await readBounded(req))}catch{return json({error:'Invalid request'},400)}
   if(!payload||!(payload.expectedRevision===null||(typeof payload.expectedRevision==='string'&&/^[0-9a-f]{32}$/.test(payload.expectedRevision)))||typeof payload.encrypted!=='string'||payload.encrypted.length>1_500_000)return json({error:'Invalid request'},400);
   try{const e=JSON.parse(payload.encrypted);if(e?.format!=='hub-encrypted-transfer'||e?.version!==1||e?.cipher!=='AES-256-GCM'||typeof e?.data!=='string')throw Error()}catch{return json({error:'Encrypted transfer required'},400)}
   const digest=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(payload.encrypted)));const next=revision();const result=await this.state.storage.transaction(async tx=>{const old=await tx.get('vault');if(old&&!same(old.auth,hash))return {status:404};if(payload.expectedRevision!==(old?.revision||null))return {status:409};const now=Date.now(),writes=(old?.writes||[]).filter(x=>now-x<60_000);if(writes.length>=30)return {status:429};writes.push(now);const epoch=old?.epoch||revision(),sequence=(old?.sequence||0)+1;const history=[...(old?.history||[]),{revision:next,epoch,sequence,digest}].slice(-16);await tx.put('vault',{auth:hash,revision:next,epoch,sequence,encrypted:payload.encrypted,writes,history});return {status:200,epoch,sequence}});
   return result.status===200?json({revision:next,epoch:result.epoch,sequence:result.sequence}):json({error:result.status===409?'Conflict':'Not found'},result.status);
  }
  if(req.method==='DELETE'){
   const expected=req.headers.get('If-Match');if(!expected||!/^[0-9a-f]{32}$/.test(expected))return json({error:'Revision required'},400);
   const result=await this.state.storage.transaction(async tx=>{const old=await tx.get('vault');if(!old||!same(old.auth,hash))return 404;if(old.revision!==expected)return 409;await tx.delete('vault');return 200});return result===200?json({deleted:true}):json({error:result===409?'Conflict':'Not found'},result);
  }
  return json({error:'Method not allowed'},405);
 }
}
export default {async fetch(req,env){
 // Deliberately closed unless the local config explicitly sets this non-secret flag.
 if(env.LAB_ENABLED!=='local-only')return json({error:'Not found'},404);
 const u=new URL(req.url),match=/^\/v1\/vault\/([0-9a-f]{64})$/.exec(u.pathname);if(!match||u.search||!['GET','PUT','DELETE'].includes(req.method)||!validAuth(req))return json({error:'Not found'},404);
 if(req.headers.get('Origin')!==env.ALLOWED_ORIGIN)return json({error:'Not found'},404);
 const id=env.SYNC_VAULT.idFromName(match[1]),stub=env.SYNC_VAULT.get(id);return stub.fetch(req);
}};
