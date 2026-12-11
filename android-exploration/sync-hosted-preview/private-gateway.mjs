// Restricted research gateway. Not production auth; use synthetic profiles only.
import {bridgeSyncPreview} from './gateway-bridge.mjs';
export {LoginBudget} from './login-budget.mjs';
const valid=x=>/^[a-f0-9]{64}$/.test(x||'');
function same(a,b){if(!valid(a)||!valid(b))return false;let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const base={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'same-origin','x-frame-options':'DENY'};
const notFound=()=>new Response('Not found',{status:404,headers:base});
function configured(e){try{return e.PREVIEW_MODE==='synthetic-v1'&&valid(e.PREVIEW_ACCESS)&&valid(e.SYNC_PREVIEW_INVITATION)&&valid(e.SYNC_PREVIEW_GATEWAY_SECRET)&&valid(e.PREVIEW_SESSION_SECRET)&&e.PREVIEW_LOGIN_BUDGET?.get&&![e.PREVIEW_ACCESS,e.SYNC_PREVIEW_INVITATION,e.SYNC_PREVIEW_GATEWAY_SECRET].some(x=>same(x,e.PREVIEW_SESSION_SECRET))&&!same(e.PREVIEW_ACCESS,e.SYNC_PREVIEW_INVITATION)&&!same(e.PREVIEW_ACCESS,e.SYNC_PREVIEW_GATEWAY_SECRET)&&!same(e.SYNC_PREVIEW_INVITATION,e.SYNC_PREVIEW_GATEWAY_SECRET)&&new URL(e.PREVIEW_ORIGIN).origin===e.PREVIEW_ORIGIN&&new URL(e.PREVIEW_ORIGIN).protocol==='https:'&&e.PREVIEW_WEB?.fetch&&e.SYNC_PREVIEW_SERVICE?.fetch}catch{return false}}
const SESSION_NAME='__Host-hub_preview_session',SESSION_SECONDS=7200;
const encodeHex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
const decodeHex=text=>Uint8Array.from(text.match(/../g)||[],x=>parseInt(x,16));
async function sign(secret,text){const key=await crypto.subtle.importKey('raw',decodeHex(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);return encodeHex(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode('hub-preview-session-v1:'+text)))}
async function newSession(secret){const expiry=Math.floor(Date.now()/1000)+SESSION_SECONDS,nonce=encodeHex(crypto.getRandomValues(new Uint8Array(16))),payload=`v1.${expiry}.${nonce}`;return `${payload}.${await sign(secret,payload)}`}
async function session(req,secret){const pieces=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(`${SESSION_NAME}=`));if(pieces.length!==1)return false;const value=pieces[0].slice(SESSION_NAME.length+1),m=/^(v1\.([0-9]{10})\.([a-f0-9]{32}))\.([a-f0-9]{64})$/.exec(value);if(!m)return false;const now=Math.floor(Date.now()/1000),expiry=Number(m[2]);if(expiry<=now||expiry>now+SESSION_SECONDS)return false;return same(m[4],await sign(secret,m[1]))}
async function consumeLogin(env){try{const stub=env.PREVIEW_LOGIN_BUDGET.get(env.PREVIEW_LOGIN_BUDGET.idFromName('global-v1'));const r=await stub.fetch(new Request('https://login-budget.invalid/',{method:'POST'}));return r.status===204?204:r.status===429?429:503}catch{return 503}}

function loginPage(){return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hub sync test</title><style>body{background:#09090b;color:#f4f4f5;font:16px system-ui;max-width:38rem;margin:12vh auto;padding:1rem}section{background:#18181b;padding:1.5rem;border-radius:1rem}input,button{box-sizing:border-box;width:100%;padding:.8rem;margin-top:.6rem;border-radius:.5rem}button{font-weight:bold}p{line-height:1.5}</style><section><h1>Private sync test</h1><p>Synthetic test data only. This is not production Hub or a backup.</p><form method="post" action="/__preview/login"><label>Test access code<input name="access" type="password" maxlength="64" autocomplete="off" required></label><button>Enter test</button></form></section></html>`,{headers:{...base,'content-type':'text/html;charset=utf-8','content-security-policy':"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"}})}
async function boundedForm(req){if(req.headers.get('content-type')!=='application/x-www-form-urlencoded'||Number(req.headers.get('content-length')||0)>512)return '';const r=req.body?.getReader();if(!r)return '';let n=0,chunks=[];while(true){const x=await r.read();if(x.done)break;n+=x.value.length;if(n>512){await r.cancel();return ''}chunks.push(x.value)}const out=new Uint8Array(n);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length}try{const form=new URLSearchParams(new TextDecoder('utf-8',{fatal:true}).decode(out));return [...form.keys()].length===1?form.get('access')||'':''}catch{return ''}}
export default {async fetch(req,env){
 if(!configured(env))return notFound();const u=new URL(req.url);if(u.origin!==env.PREVIEW_ORIGIN||u.search&&u.pathname.startsWith('/__preview/'))return notFound();
 if(u.pathname==='/__preview/login'){
  if(req.method==='GET')return loginPage();if(req.method!=='POST'||req.headers.get('origin')!==env.PREVIEW_ORIGIN)return notFound();
  const budget=await consumeLogin(env);if(budget!==204)return new Response('Test sign-in temporarily unavailable.',{status:budget,headers:{...base,'content-type':'text/plain;charset=utf-8'}});
  if(!same(await boundedForm(req),env.PREVIEW_ACCESS))return new Response('Invalid test access code.',{status:403,headers:{...base,'content-type':'text/plain;charset=utf-8'}});
  const value=await newSession(env.PREVIEW_SESSION_SECRET);return new Response(null,{status:303,headers:{...base,location:'/sync-preview-test','set-cookie':`${SESSION_NAME}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${SESSION_SECONDS}`}});
 }
 if(u.pathname==='/__preview/logout'){
  if(req.method!=='POST'||req.headers.get('origin')!==env.PREVIEW_ORIGIN||!await session(req,env.PREVIEW_SESSION_SECRET))return notFound();
  return new Response(null,{status:303,headers:{...base,location:'/__preview/login','set-cookie':`${SESSION_NAME}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`}});
 }
 if(!await session(req,env.PREVIEW_SESSION_SECRET))return notFound();
 if(u.pathname.startsWith('/api/sync-preview/')){
  const h=new Headers(req.headers);h.set('x-hub-sync-invitation',env.SYNC_PREVIEW_INVITATION);const init={method:req.method,headers:h,redirect:'manual'};if(req.method==='PUT'){init.body=req.body;init.duplex='half'}
  return bridgeSyncPreview(new Request(req.url,init),env);
 }
 if(!['GET','HEAD'].includes(req.method)||u.pathname.startsWith('/api/')||u.pathname.startsWith('/.well-known/'))return notFound();
 const h=new Headers(req.headers);for(const n of ['authorization','cookie','host','origin','referer','proxy-authorization','x-hub-internal-gateway','x-hub-sync-invitation'])h.delete(n);
 try{const r=await env.PREVIEW_WEB.fetch(new Request(new URL(u.pathname+u.search,'https://research-web.invalid'),{method:req.method,headers:h,redirect:'manual'}));const out=new Headers(r.headers);out.delete('set-cookie');out.set('cache-control','no-store');out.set('x-content-type-options','nosniff');out.set('referrer-policy','same-origin');return new Response(r.body,{status:r.status,headers:out})}catch{return new Response('Test web unavailable',{status:503,headers:base})}
}};
