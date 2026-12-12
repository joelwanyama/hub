// FCM HTTP v1 sender for the dedicated Hub notification worker.
// The service-account private key and sender identity are server secrets, never APK contents.
const enc = new TextEncoder();
const b64url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
let cached = null;
export function clearFcmTokenCache(){cached=null}
export async function sendFcm(env, registration, message, options={}) {
  const {FCM_PROJECT_ID:project, FCM_CLIENT_EMAIL:email, FCM_PRIVATE_KEY:pem} = env;
  if(typeof project!=='string'||!/^[a-z][a-z0-9-]{4,61}[a-z0-9]$/.test(project)||typeof email!=='string'||!/^[-a-zA-Z0-9_.]+@[-a-zA-Z0-9_.]+\.iam\.gserviceaccount\.com$/.test(email)||typeof pem!=='string'||pem.length>8000) throw new Error('FCM sender not configured');
  if(typeof registration!=='string'||registration.length<20||registration.length>4096||!/^[A-Za-z0-9_:\-.]+$/.test(registration)) throw new Error('Invalid FCM registration');
  if(!message||typeof message.title!=='string'||message.title.length>120||typeof message.body!=='string'||message.body.length>500||!['/settings','/matches','/my-list'].includes(message.url))throw new Error('Invalid notification');
  const now=Math.floor((options.now?.() ?? Date.now())/1000), request=options.fetch || fetch;
  if(!cached||cached.email!==email||cached.project!==project||cached.key!==pem||cached.until<=now+60){
    let der;try{const body=pem.replace(/\\n/g,'\n').replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,'');der=Uint8Array.from(atob(body),c=>c.charCodeAt(0))}catch{throw new Error('Invalid FCM key')}
    let key;try{key=await crypto.subtle.importKey('pkcs8',der,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign'])}catch{throw new Error('FCM_KEY_IMPORT_FAILED')}
    const head=b64url(enc.encode(JSON.stringify({alg:'RS256',typ:'JWT'})));
    const claims=b64url(enc.encode(JSON.stringify({iss:email,scope:'https://www.googleapis.com/auth/firebase.messaging',aud:'https://oauth2.googleapis.com/token',iat:now,exp:now+3600})));
    const input=`${head}.${claims}`;let signature;try{signature=b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(input)))}catch{throw new Error('FCM_JWT_SIGN_FAILED')}
    let response;try{response=await request('https://oauth2.googleapis.com/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:`${input}.${signature}`}),redirect:'manual',signal:AbortSignal.timeout(10000)})}catch(error){const name=error instanceof Error?error.name:'';throw new Error(name==='TypeError'?'FCM_TOKEN_TYPE_ERROR':name==='TimeoutError'?'FCM_TOKEN_TIMEOUT':name==='AbortError'?'FCM_TOKEN_ABORT':'FCM_TOKEN_OTHER')}
    if(!response.ok)throw new Error('FCM authorization failed');const data=await response.json();if(typeof data.access_token!=='string'||!Number.isFinite(data.expires_in)||data.expires_in<120)throw new Error('Invalid FCM authorization response');
    cached={email,project,key:pem,token:data.access_token,until:now+Math.min(data.expires_in,3600)};
  }
  const response=await request(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`,{method:'POST',headers:{'content-type':'application/json',authorization:`Bearer ${cached.token}`},body:JSON.stringify({message:{token:registration,notification:{title:message.title,body:message.body},data:{path:message.url},android:{ttl:'3600s',notification:{channel_id:'hub_alerts'}}}}),redirect:'manual',signal:AbortSignal.timeout(10000)});
  if(response.status===401)cached=null;
  return response;
}
