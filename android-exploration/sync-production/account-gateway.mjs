// Experimental composition, closed unless explicitly configured; do not expose yet.
// No rate controls, edge abuse controls, public rollout or UI are implemented here.
import {beginGoogleOAuth,validateGoogleCallback,exchangeGoogleCode} from './google-oauth.mjs';
import {fetchGoogleKeys,verifyGoogleIdentity} from './google-identity.mjs';
import {routeAccountVault,scopedVaultId} from './account-vault.mjs';
export {AccountRateBudget} from './account-rate-budget.mjs';
export {OAuthTransaction} from './oauth-transaction.mjs';
export {IdentitySession} from './identity-session.mjs';
export {IdentityRegistry} from './identity-registry.mjs';
export {RecoverableVault} from './recoverable-vault.mjs';
const COOKIE='__Host-hub_sync_session',BIND='__Host-hub_oauth_binding',token=/^[A-Za-z0-9_-]{43}$/,hex64=/^[a-f0-9]{64}$/;
const rand=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
const head={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'none'; frame-ancestors 'none'"};
const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{...head,'content-type':'application/json'}}),notFound=()=>reply(404,{error:'Not found'}),unavailable=()=>reply(503,{error:'Unavailable'});
function cookie(req,name){const values=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(name+'='));if(values.length!==1)return '';const v=values[0].slice(name.length+1);return token.test(v)?v:''}
function validEnv(e){try{const u=new URL(e.ACCOUNT_ORIGIN);return e.ACCOUNT_GATEWAY_MODE==='isolated-test-v1'&&u.origin===e.ACCOUNT_ORIGIN&&u.protocol==='https:'&&/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(e.GOOGLE_CLIENT_ID||'')&&typeof e.GOOGLE_CLIENT_SECRET==='string'&&e.GOOGLE_CLIENT_SECRET.length>=16&&e.GOOGLE_CLIENT_SECRET.length<=512&&hex64.test(e.ACCOUNT_SCOPING_SECRET||'')&&[e.OAUTH_TX,e.IDENTITY_SESSION,e.IDENTITY_REGISTRY,e.ACCOUNT_VAULT,e.ACCOUNT_BUDGET].every(x=>x?.get&&x?.idFromName)}catch{return false}}
async function call(ns,id,path,body){const r=await ns.get(ns.idFromName(id)).fetch(new Request('https://identity.internal/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));return r}
async function budget(ns,id,scope,kind){try{const r=await ns.get(ns.idFromName(id)).fetch(new Request('https://budget.internal/',{method:'POST',headers:{'x-budget-scope':scope,'x-budget-kind':kind}}));return r.status===204?204:r.status===429?429:503}catch{return 503}}
const rateReply=status=>status===429?reply(429,{error:'Rate limited'}):unavailable();
function redirect(location,cookies=[]){const h=new Headers({...head,location});for(const c of cookies)h.append('set-cookie',c);return new Response(null,{status:303,headers:h})}
const clearBind=`${BIND}=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0`,clearSession=`${COOKIE}=; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=0`;
async function registry(env,subject,action){const id=await scopedVaultId(env.ACCOUNT_SCOPING_SECRET,subject,'f'.repeat(64)),r=await call(env.IDENTITY_REGISTRY,id,action,{});if(r.status!==200)throw Error('Registry unavailable');const x=await r.json();if(!/^[a-f0-9]{32}$/.test(x?.epoch||''))throw Error('Invalid registry response');return x.epoch}
async function session(req,env){const value=cookie(req,COOKIE);if(!value)return null;const res=await call(env.IDENTITY_SESSION,await digest(value),'verify',{token:value});if(res.status!==200)return null;const x=await res.json();if(x?.provider!=='google'||typeof x.subject!=='string'||!/^[0-9]{1,255}$/.test(x.subject)||!/^[a-f0-9]{32}$/.test(x.epoch||''))return null;if(await registry(env,x.subject,'current')!==x.epoch)return null;return {value,subject:x.subject}}
// Dependency injection is solely for local mock-provider tests; deployed default uses fixed Google endpoints.
export function createAccountGateway(deps={exchange:exchangeGoogleCode,keys:fetchGoogleKeys,verify:verifyGoogleIdentity}){return {async fetch(req,env){
 if(!validEnv(env))return notFound();const u=new URL(req.url);if(u.origin!==env.ACCOUNT_ORIGIN)return notFound();const callback=env.ACCOUNT_ORIGIN+'/auth/google/callback';
 try{
  const authPath=['/auth/google/start','/auth/google/callback'].includes(u.pathname),accountPath=u.pathname.startsWith('/api/account-sync/'),known=authPath||accountPath||['/auth/session','/auth/logout','/auth/logout-all'].includes(u.pathname);if(!known)return notFound();const kind=authPath?'auth':accountPath&&req.method!=='GET'?'write':'read',global=await budget(env.ACCOUNT_BUDGET,'global-v1','global',kind);if(global!==204)return rateReply(global);
  if(u.pathname==='/auth/google/start'){
   if(req.method!=='GET'||u.search)return notFound();const binding=rand(),created=await beginGoogleOAuth({clientId:env.GOOGLE_CLIENT_ID,redirectUri:callback}),t=created.transaction;
   const r=await call(env.OAUTH_TX,t.state,'create',{...t,binding});if(r.status!==201)return unavailable();return redirect(created.url,[`${BIND}=${binding}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=300`]);
  }
  if(u.pathname==='/auth/google/callback'){
   if(req.method!=='GET')return notFound();const states=u.searchParams.getAll('state'),binding=cookie(req,BIND);if(states.length!==1||!token.test(states[0])||!binding)return notFound();const state=states[0];let code;try{code=validateGoogleCallback(req.url,{state,redirectUri:callback})}catch{return notFound()}
   const tx=await call(env.OAUTH_TX,state,'consume',{state,binding});if(tx.status!==200)return notFound();const transaction=await tx.json();if(transaction.state!==state||transaction.redirectUri!==callback)return notFound();
   const signal=AbortSignal.timeout(10000),idToken=await deps.exchange({clientId:env.GOOGLE_CLIENT_ID,clientSecret:env.GOOGLE_CLIENT_SECRET,code,transaction,signal}),jwks=await deps.keys({signal}),identity=await deps.verify(idToken,{clientId:env.GOOGLE_CLIENT_ID,nonce:transaction.nonce,jwks});
   if(identity?.provider!=='google'||typeof identity.subject!=='string'||!/^[0-9]{1,255}$/.test(identity.subject))return notFound();const epoch=await registry(env,identity.subject,'current'),sessionToken=rand(),created=await call(env.IDENTITY_SESSION,await digest(sessionToken),'create',{token:sessionToken,subject:identity.subject,epoch});if(created.status!==201)return unavailable();
   return redirect('/auth/session',[clearBind,`${COOKIE}=${sessionToken}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=7200`]);
  }
  if(u.pathname==='/auth/session'){
   if(req.method!=='GET'||u.search)return notFound();const current=await session(req,env);return current?reply(200,{authenticated:true}):notFound();
  }
  if(u.pathname==='/auth/logout'||u.pathname==='/auth/logout-all'){
   if(req.method!=='POST'||u.search||req.headers.get('origin')!==env.ACCOUNT_ORIGIN)return notFound();const current=await session(req,env);if(!current)return notFound();if(u.pathname==='/auth/logout-all')await registry(env,current.subject,'rotate');const r=await call(env.IDENTITY_SESSION,await digest(current.value),'revoke',{token:current.value});if(r.status!==200&&u.pathname!=='/auth/logout-all')return unavailable();return redirect('/auth/session',[clearSession]);
  }
  if(accountPath){const current=await session(req,env);if(!current)return notFound();const accountId=await scopedVaultId(env.ACCOUNT_SCOPING_SECRET,current.subject,'0'.repeat(64)),perAccount=await budget(env.ACCOUNT_BUDGET,`account-v1:${accountId}`,'account',kind);if(perAccount!==204)return rateReply(perAccount);return routeAccountVault(req,env,current.subject)}
  return notFound();
 }catch{return unavailable()}
}}}
export default createAccountGateway();
