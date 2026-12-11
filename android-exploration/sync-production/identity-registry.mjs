// Internal-only Durable Object: one revocation generation per verified Google subject.
// Requests must come from the trusted account gateway; this is not a public endpoint.
const hex=b=>Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('');
const fresh=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
export class IdentityRegistry {
 constructor(state){this.state=state}
 async fetch(req){const u=new URL(req.url);if(req.method!=='POST'||u.search||!['/current','/rotate'].includes(u.pathname))return new Response(null,{status:404});const epoch=await this.state.storage.transaction(async tx=>{let v=await tx.get('epoch');if(!v||u.pathname==='/rotate'){v=fresh();await tx.put('epoch',v)}return v});return Response.json({epoch},{headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}})}
}
