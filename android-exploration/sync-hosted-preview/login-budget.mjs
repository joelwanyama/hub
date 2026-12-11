// One global fixed-minute budget for a tiny synthetic preview. Not a replacement for edge WAF.
export class LoginBudget {
 constructor(state){this.state=state}
 async fetch(req){
  if(req.method!=='POST')return new Response(null,{status:404});
  const window=Math.floor(Date.now()/60000);
  const allowed=await this.state.storage.transaction(async tx=>{const old=await tx.get('login-budget');const b=old?.window===window?old:{window,count:0};if(b.count>=12)return false;b.count++;await tx.put('login-budget',b);return true});
  return new Response(null,{status:allowed?204:429,headers:{'cache-control':'no-store'}});
 }
}
