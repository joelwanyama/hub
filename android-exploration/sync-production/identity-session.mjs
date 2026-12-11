// Internal binding only. Caller supplies subject ONLY after Google ID-token verification.
// Client bearer/session tokens are random 256-bit values and must never be logged.
const token=/^[A-Za-z0-9_-]{43}$/;
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0}
const response=(status,value)=>new Response(value===undefined?null:JSON.stringify(value),{status,headers:{'cache-control':'no-store','content-type':'application/json','x-content-type-options':'nosniff'}});
async function read(req){const r=req.body?.getReader();if(!r)throw Error();let n=0,chunks=[];while(true){const x=await r.read();if(x.done)break;n+=x.value.length;if(n>1024){await r.cancel();throw Error()}chunks.push(x.value)}const out=new Uint8Array(n);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out))}
export class IdentitySession {
 constructor(state){this.state=state}
 async fetch(req){
  const u=new URL(req.url);if(req.method!=='POST'||u.search||!['/create','/verify','/revoke'].includes(u.pathname)||req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length')||0)>1024)return response(400);
  let body;try{body=await read(req)}catch{return response(400)}if(!body||typeof body!=='object'||!token.test(body.token||''))return response(400);const hash=await digest(body.token),now=Date.now();
  if(u.pathname==='/create'){
   if(Object.keys(body).sort().join(',')!=='epoch,subject,token'||!/^[a-f0-9]{32}$/.test(body.epoch||'')||typeof body.subject!=='string'||!/^[0-9]{1,255}$/.test(body.subject))return response(400);
   const created=await this.state.storage.transaction(async tx=>{if(await tx.get('used'))return false;await tx.put('used',true);await tx.put('session',{hash,subject:body.subject,epoch:body.epoch,expires:now+7200000});await tx.setAlarm(now+7200000);return true});return response(created?201:409);
  }
  if(Object.keys(body).sort().join(',')!=='token')return response(400);
  const result=await this.state.storage.transaction(async tx=>{const session=await tx.get('session');if(!session)return null;if(session.expires<=now){await tx.delete('session');return null}if(!same(session.hash,hash))return null;if(u.pathname==='/revoke'){await tx.delete('session');return {revoked:true}}return {provider:'google',subject:session.subject,epoch:session.epoch,expires:session.expires}});
  return result?response(200,result):response(404);
 }
 async alarm(){await this.state.storage.deleteAll()}
}
