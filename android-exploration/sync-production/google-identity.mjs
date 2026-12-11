// A closed, independently testable Google OIDC ID-token verifier. Not a login endpoint.
// The caller owns OAuth state, nonce generation, PKCE, token exchange and session management.
const ISSUERS=new Set(['https://accounts.google.com','accounts.google.com']);
const CLIENT=/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/;
const PART=/^[A-Za-z0-9_-]+$/;
const encoder=new TextEncoder();
const denied=()=>new Error('Google identity verification failed.');
function decode(segment,limit){
 if(typeof segment!=='string'||!PART.test(segment)||segment.length%4===1||segment.length>limit*2)throw denied();
 try{const padded=segment.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-segment.length%4)%4),binary=atob(padded),bytes=Uint8Array.from(binary,x=>x.charCodeAt(0));if(bytes.length>limit)throw denied();const canonical=btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');if(canonical!==segment)throw denied();return bytes}catch{throw denied()}
}
function parse(segment,limit){try{const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(segment,limit)));if(!x||typeof x!=='object'||Array.isArray(x))throw denied();return x}catch{throw denied()}}
function match(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
/** Verify a freshly exchanged ID token against a trusted keyset. No network or side effects.
 * Identity is the stable Google subject, never the mutable email address. */
export async function verifyGoogleIdentity(token,{clientId,nonce,jwks,now=Math.floor(Date.now()/1000)}={}){
 if(!CLIENT.test(clientId||'')||typeof nonce!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(nonce)||!Number.isSafeInteger(now)||typeof token!=='string'||token.length>16000)throw denied();
 const parts=token.split('.');if(parts.length!==3)throw denied();const h=parse(parts[0],2048),claims=parse(parts[1],8192),sig=decode(parts[2],1024);
 if(h.alg!=='RS256'||typeof h.kid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(h.kid)||h.crit!==undefined||h.jku!==undefined||h.x5u!==undefined)throw denied();
 if(!jwks||!Array.isArray(jwks.keys)||jwks.keys.length<1||jwks.keys.length>32)throw denied();const matches=jwks.keys.filter(k=>k&&k.kid===h.kid);if(matches.length!==1)throw denied();const k=matches[0];
 if(k.kty!=='RSA'||k.alg!=='RS256'||k.use!=='sig'||typeof k.n!=='string'||typeof k.e!=='string')throw denied();const modulus=decode(k.n,1024),exponent=decode(k.e,8);if(modulus.length<256||modulus.length>512||exponent.length<1)throw denied();
 let ok=false;try{const key=await crypto.subtle.importKey('jwk',{kty:'RSA',n:k.n,e:k.e,alg:'RS256',ext:true},{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);ok=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,sig,encoder.encode(`${parts[0]}.${parts[1]}`))}catch{throw denied()}if(!ok)throw denied();
 const audience=claims.aud;if(!(audience===clientId||(Array.isArray(audience)&&audience.length>0&&audience.length<=10&&audience.every(x=>typeof x==='string')&&audience.includes(clientId))))throw denied();
 if((Array.isArray(audience)&&audience.length>1&&claims.azp!==clientId)||(claims.azp!==undefined&&claims.azp!==clientId))throw denied();
 if(!ISSUERS.has(claims.iss)||typeof claims.sub!=='string'||!/^[0-9]{1,255}$/.test(claims.sub)||!match(claims.nonce,nonce))throw denied();
 if(!Number.isSafeInteger(claims.exp)||!Number.isSafeInteger(claims.iat)||claims.exp<=now||claims.iat>now+60||claims.iat<now-600||claims.exp<=claims.iat||claims.exp>claims.iat+7200||(claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>now+60)))throw denied();
 return {provider:'google',subject:claims.sub};
}
/** Only call Google's fixed HTTPS JWKS URL. No token-controlled key URLs. */
export async function fetchGoogleKeys({signal}={}){
 const response=await fetch('https://www.googleapis.com/oauth2/v3/certs',{method:'GET',redirect:'manual',headers:{accept:'application/json'},signal});
 if(!response.ok||!response.body)throw denied();const reader=response.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>65536){await reader.cancel();throw denied()}chunks.push(value)}}finally{reader.releaseLock()}
 const data=new Uint8Array(size);let at=0;for(const c of chunks){data.set(c,at);at+=c.length}let parsed;try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))}catch{throw denied()}if(!parsed||!Array.isArray(parsed.keys)||parsed.keys.length>32)throw denied();return parsed;
}
