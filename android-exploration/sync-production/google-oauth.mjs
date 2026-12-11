// Primitives only; the caller must store these values securely in a one-time,
// short-lived server-side transaction and bind that transaction to the browser.
const enc=new TextEncoder(),b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const CLIENT=/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/;
function same(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
const invalid=()=>new Error('Invalid Google sign-in transaction.');
function callbackUri(value){try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/auth/google/callback'||u.href!==value)throw invalid();return u.href}catch{throw invalid()}}
export async function beginGoogleOAuth({clientId,redirectUri}){
 if(!CLIENT.test(clientId||''))throw invalid();const callback=callbackUri(redirectUri),state=random(),nonce=random(),verifier=random();const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier))));
 const u=new URL('https://accounts.google.com/o/oauth2/v2/auth');u.search=new URLSearchParams({client_id:clientId,redirect_uri:callback,response_type:'code',scope:'openid',state,nonce,code_challenge:challenge,code_challenge_method:'S256'}).toString();
 return {url:u.href,transaction:{state,nonce,verifier,redirectUri:callback}};
}
/** Reject duplicate or unexpected parameters, state mismatch, provider errors and malformed codes.
 * A successful return does NOT consume the transaction: the server must atomically consume it. */
export function validateGoogleCallback(url,transaction){
 if(!transaction||typeof transaction.state!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(transaction.state))throw invalid();let u;try{u=new URL(url);if(u.origin+u.pathname!==callbackUri(transaction.redirectUri)||u.hash)throw invalid()}catch{throw invalid()}
 const allowed=new Set(['state','code','scope','authuser','prompt','hd','iss']);for(const [k] of u.searchParams)if(!allowed.has(k)||u.searchParams.getAll(k).length!==1)throw invalid();
 const iss=u.searchParams.get('iss'),hd=u.searchParams.get('hd');if((iss!==null&&iss!=='https://accounts.google.com')||(hd!==null&&(!/^[A-Za-z0-9.-]{1,253}$/.test(hd)||hd.startsWith('.')||hd.endsWith('.'))))throw invalid();const state=u.searchParams.get('state'),code=u.searchParams.get('code');if(!same(state,transaction.state)||typeof code!=='string'||!/^[A-Za-z0-9_./-]{1,2048}$/.test(code))throw invalid();return code;
}
/** The one-time state must already have been consumed before calling this function. */
export async function exchangeGoogleCode({clientId,clientSecret,code,transaction,signal}){
 if(!CLIENT.test(clientId||'')||typeof clientSecret!=='string'||clientSecret.length<16||clientSecret.length>512||typeof code!=='string'||!/^[A-Za-z0-9_./-]{1,2048}$/.test(code)||!transaction||typeof transaction.verifier!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(transaction.verifier))throw invalid();
 const redirectUri=callbackUri(transaction.redirectUri),body=new URLSearchParams({client_id:clientId,client_secret:clientSecret,code,code_verifier:transaction.verifier,redirect_uri:redirectUri,grant_type:'authorization_code'});
 let r;try{r=await fetch('https://oauth2.googleapis.com/token',{method:'POST',redirect:'manual',headers:{'content-type':'application/x-www-form-urlencoded',accept:'application/json'},body,signal})}catch{throw invalid()}
 if(!r.ok||!r.body)throw invalid();const reader=r.body.getReader(),chunks=[];let n=0;try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>32768){await reader.cancel();throw invalid()}chunks.push(x.value)}}catch{throw invalid()}finally{reader.releaseLock()}
 const bytes=new Uint8Array(n);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length}let value;try{value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))}catch{throw invalid()}if(!value||typeof value.id_token!=='string'||value.id_token.length>16000||value.id_token.length<32)throw invalid();return value.id_token;
}
