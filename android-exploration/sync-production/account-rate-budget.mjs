// Internal-only Durable Object. Defense in depth, not a replacement for edge WAF.
// Distinct namespace IDs are selected by the trusted gateway, never by a caller.
export class AccountRateBudget {
 constructor(state){this.state=state}
 async fetch(req){
  const scope=req.headers.get('x-budget-scope'),kind=req.headers.get('x-budget-kind');if(req.method!=='POST'||!['global','account','ip'].includes(scope)||!['auth','read','write'].includes(kind)||(scope==='account'&&kind==='auth')||(scope==='ip'&&kind!=='auth'))return new Response(null,{status:400});
  const minute=Math.floor(Date.now()/60000),allowed=await this.state.storage.transaction(async tx=>{const old=await tx.get('counter'),v=old?.minute===minute?old:{minute,total:0,writes:0,auth:0};
   if(scope==='global'&&(v.total>=1200||(kind==='write'&&v.writes>=300)||(kind==='auth'&&v.auth>=60)))return false;
   if(scope==='account'&&(v.total>=240||(kind==='write'&&v.writes>=60)))return false;
   if(scope==='ip'&&v.auth>=12)return false;
   v.total++;if(kind==='write')v.writes++;if(kind==='auth')v.auth++;await tx.put('counter',v);return true});
  return new Response(null,{status:allowed?204:429,headers:{'cache-control':'no-store'}});
 }
}
