// Internal service binding only. Never expose this Durable Object as a public route.
// Each opaque random OAuth state routes to a distinct object. Browser binding is a
// separate 256-bit secret held in a host-only HttpOnly cookie.
const token=/^[A-Za-z0-9_-]{43}$/;
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
const reply=(status,data)=>new Response(data===undefined?null:JSON.stringify(data),{status,headers:{'cache-control':'no-store','content-type':'application/json','x-content-type-options':'nosniff'}});
function validRedirect(s){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==='/auth/google/callback'&&u.href===s}catch{return false}}
export class OAuthTransaction {
 constructor(state){this.state=state}
 async fetch(req){
  const u=new URL(req.url);if(req.method!=='POST'||u.search||!['/create','/consume'].includes(u.pathname)||req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length')||0)>4096)return reply(400);
  let body;try{const reader=req.body?.getReader();if(!reader)throw Error();const chunks=[];let n=0;while(true){const r=await reader.read();if(r.done)break;n+=r.value.length;if(n>4096){await reader.cancel();throw Error()}chunks.push(r.value)}const all=new Uint8Array(n);let offset=0;for(const chunk of chunks){all.set(chunk,offset);offset+=chunk.length}body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all))}catch{return reply(400)}
  if(!body||typeof body!=='object'||!token.test(body.state||'')||!token.test(body.binding||''))return reply(400);
  const binding=await digest(body.binding),now=Date.now();
  if(u.pathname==='/create'){
   if(Object.keys(body).sort().join(',')!=='binding,nonce,redirectUri,state,verifier'||!token.test(body.nonce||'')||!token.test(body.verifier||'')||!validRedirect(body.redirectUri))return reply(400);
   const made=await this.state.storage.transaction(async tx=>{if(await tx.get('used'))return false;await tx.put('used',true);await tx.put('transaction',{state:body.state,binding,nonce:body.nonce,verifier:body.verifier,redirectUri:body.redirectUri,expires:now+300000});await tx.setAlarm(now+300000);return true});
   if(!made)return reply(409);return reply(201);
  }
  if(Object.keys(body).sort().join(',')!=='binding,state')return reply(400);
  const value=await this.state.storage.transaction(async tx=>{const saved=await tx.get('transaction');if(!saved)return null;if(saved.expires<=now){await tx.delete('transaction');return null}if(!same(saved.state,body.state)||!same(saved.binding,binding))return null;await tx.delete('transaction');return {state:saved.state,nonce:saved.nonce,verifier:saved.verifier,redirectUri:saved.redirectUri}});
  return value?reply(200,value):reply(404);
 }
 async alarm(){await this.state.storage.deleteAll()}
}
