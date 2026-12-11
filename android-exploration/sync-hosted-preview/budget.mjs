// Global, fixed-window budget for the isolated preview, not a substitute for edge WAF.
// Route to one fixed Durable Object ID. Counts all admitted traffic, including failures.
export class PreviewBudget {
 constructor(state){this.state=state}
 async fetch(req){
  if(req.method!=='POST'||!['GET','PUT','DELETE'].includes(req.headers.get('x-sync-method')))return new Response(null,{status:404});
  const now=Date.now(),window=Math.floor(now/60000),write=req.headers.get('x-sync-method')!=='GET';
  const allowed=await this.state.storage.transaction(async tx=>{
   const old=await tx.get('budget');const b=old?.window===window?old:{window,total:0,writes:0};
   if(b.total>=120||(write&&b.writes>=20))return false;
   b.total++;if(write)b.writes++;await tx.put('budget',b);return true;
  });
  return new Response(null,{status:allowed?204:429,headers:{'cache-control':'no-store'}});
 }
}
