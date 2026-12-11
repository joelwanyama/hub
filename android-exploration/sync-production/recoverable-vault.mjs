// Isolated encrypted vault experiment. Three previous ciphertexts are retained.
// Restore is always a client-reviewed PUT against the current revision (CAS).
const MAX=1600000,H={'cache-control':'no-store','x-content-type-options':'nosniff','content-type':'application/json'},hex=bytes=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:H});
const valid=x=>/^[a-f0-9]{32}$/.test(x||'');
function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
async function body(req){if(Number(req.headers.get('content-length')||0)>MAX)throw Error();const reader=req.body?.getReader();if(!reader)throw Error();let n=0,chunks=[];while(true){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>MAX){await reader.cancel();throw Error()}chunks.push(r.value)}const out=new Uint8Array(n);let off=0;for(const c of chunks){out.set(c,off);off+=c.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out))}
const revision=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const receipt=v=>({revision:v.revision,epoch:v.epoch,sequence:v.sequence,digest:v.digest});
export class RecoverableVault {
 constructor(state){this.state=state}
 async fetch(req){
  const authorization=req.headers.get('authorization')||'',u=new URL(req.url);if(!/^Bearer [a-f0-9]{64}$/.test(authorization)||u.search)return json({error:'Not found'},404);const auth=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(authorization.slice(7))));
  const backup=/^\/backups\/([a-f0-9]{32})$/.exec(u.pathname);
  if(req.method==='GET'&&(u.pathname==='/'||u.pathname==='/backups'||backup)){
   const result=await this.state.storage.transaction(async tx=>{const v=await tx.get('vault');if(!v||!same(v.auth,auth))return null;if(u.pathname==='/')return {revision:v.revision,epoch:v.epoch,sequence:v.sequence,encrypted:v.encrypted,history:v.history||[]};const entries=await tx.get('backup-index')||[];if(!backup)return {backups:entries};if(!entries.some(x=>x.revision===backup[1]))return null;const old=await tx.get('backup:'+backup[1]);return old?{...receipt(old),encrypted:old.encrypted}:null});return result?json(result):json({error:'Not found'},404);
  }
  if(req.method==='PUT'&&u.pathname==='/'){
   if(req.headers.get('content-type')!=='application/json')return json({error:'Invalid request'},400);let p;try{p=await body(req)}catch{return json({error:'Invalid request'},400)}if(!p||!(p.expectedRevision===null||valid(p.expectedRevision))||typeof p.encrypted!=='string'||p.encrypted.length>1500000)return json({error:'Invalid request'},400);try{const e=JSON.parse(p.encrypted);if(e?.format!=='hub-encrypted-transfer'||e.version!==1||e.cipher!=='AES-256-GCM'||typeof e.data!=='string')throw Error()}catch{return json({error:'Encrypted transfer required'},400)}
   const hash=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(p.encrypted))),next=revision(),now=Date.now();const r=await this.state.storage.transaction(async tx=>{const old=await tx.get('vault');if(old&&!same(old.auth,auth))return {status:404};if(p.expectedRevision!==(old?.revision||null))return {status:409};const writes=(old?.writes||[]).filter(x=>now-x<60000);if(writes.length>=30)return {status:429};writes.push(now);const epoch=old?.epoch||revision(),sequence=(old?.sequence||0)+1,history=[...(old?.history||[]),{revision:next,epoch,sequence,digest:hash}].slice(-16);
    if(old){const previous={revision:old.revision,epoch:old.epoch,sequence:old.sequence,digest:old.digest,encrypted:old.encrypted},index=await tx.get('backup-index')||[],entries=[...index,receipt(previous)];await tx.put('backup:'+old.revision,previous);while(entries.length>3){const removed=entries.shift();await tx.delete('backup:'+removed.revision)}await tx.put('backup-index',entries)}
    await tx.put('vault',{auth,revision:next,epoch,sequence,encrypted:p.encrypted,digest:hash,writes,history});return {status:200,epoch,sequence}});return r.status===200?json({revision:next,epoch:r.epoch,sequence:r.sequence}):json({error:r.status===409?'Conflict':r.status===429?'Rate limited':'Not found'},r.status);
  }
  if(req.method==='DELETE'&&u.pathname==='/'){
   const expected=req.headers.get('if-match');if(!valid(expected))return json({error:'Revision required'},400);const status=await this.state.storage.transaction(async tx=>{const old=await tx.get('vault');if(!old||!same(old.auth,auth))return 404;if(old.revision!==expected)return 409;const index=await tx.get('backup-index')||[];for(const x of index)await tx.delete('backup:'+x.revision);await tx.delete('backup-index');await tx.delete('vault');return 200});return status===200?json({deleted:true}):json({error:status===409?'Conflict':'Not found'},status);
  }
  return json({error:'Not found'},404);
 }
}
