import {buildPushPayload} from '@block65/webcrypto-web-push';
import {sendFcm} from './fcm.mjs';
interface Env { DB:D1Database; VAPID_PUBLIC:string; VAPID_PRIVATE:string; FCM_PROJECT_ID?:string; FCM_CLIENT_EMAIL?:string; FCM_PRIVATE_KEY?:string }
type Prefs={matches:string[];leagues:string[];titles:string[]};
type Match={id:string;home:string;away:string;league:string;group:string;score:string|null};
type Row={id:string;subscription:string;preferences:string;snapshot:string;test_due:number};
const ORIGIN='https://hub-cloudflare.hub-2d4.workers.dev';
const cors={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Vary':'Origin','Cache-Control':'no-store'};
const out=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
function allowedEndpoint(s:string){try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com'||u.hostname.endsWith('.push.apple.com'))}catch{return false}}
function validToken(s:unknown):s is string{return typeof s==='string'&&/^[A-Za-z0-9_-]{43}$/.test(s)}
async function hash(s:string){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,'0')).join('')}
function preferences(v:unknown):Prefs|null{const p=v as Prefs;if(!p||!Array.isArray(p.matches)||!Array.isArray(p.leagues)||!Array.isArray(p.titles)||p.matches.length>100||p.leagues.length>50||p.titles.length>12)return null;if(!p.matches.every(x=>typeof x==='string'&&/^[a-z0-9]{1,100}$/i.test(x))||!p.leagues.every(x=>typeof x==='string'&&x.length>0&&x.length<=120)||!p.titles.every(x=>typeof x==='string'&&/^tmdb-(?:movie|tv|anime)-\d{1,9}$/.test(x)))return null;return {matches:[...new Set(p.matches)],leagues:[...new Set(p.leagues)],titles:[...new Set(p.titles)]}}
async function push(env:Env,subscription:any,message:{title:string;body:string;url:string}){const payload=await buildPushPayload({data:JSON.stringify(message),options:{ttl:3600}},subscription,{subject:ORIGIN,publicKey:env.VAPID_PUBLIC,privateKey:env.VAPID_PRIVATE});return fetch(subscription.endpoint,{...payload,redirect:'manual'})}
async function handle(request:Request,env:Env){
 if(request.headers.get('Origin')!==ORIGIN)return out({error:'Not allowed'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
 const path=new URL(request.url).pathname;
 if(path==='/config'&&request.method==='GET')return out({publicKey:env.VAPID_PUBLIC,android:!!(env.FCM_PROJECT_ID&&env.FCM_CLIENT_EMAIL&&env.FCM_PRIVATE_KEY)});
 if(request.method!=='POST'||!['/subscribe','/subscribe-android','/unsubscribe','/test'].includes(path))return out({error:'Not found'},404);
 if(Number(request.headers.get('content-length')||0)>16000)return out({error:'Too large'},413);
 let d:any;try{const text=await request.text();if(text.length>16000)return out({error:'Too large'},413);d=JSON.parse(text)}catch{return out({error:'Invalid request'},400)}
 if(!validToken(d?.token))return out({error:'Invalid request'},400);const id=await hash(d.token);
 if(path==='/unsubscribe'){await env.DB.prepare('DELETE FROM subscriptions WHERE id=?').bind(id).run();return out({ok:true})}
 if(path==='/test') {const row=await env.DB.prepare('SELECT last_test FROM subscriptions WHERE id=?').bind(id).first<{last_test:number}>();if(!row)return out({error:'Not subscribed'},404);if(Date.now()-row.last_test<60000)return out({error:'Please wait before trying again.'},429);await env.DB.prepare('UPDATE subscriptions SET last_test=?,test_due=? WHERE id=?').bind(Date.now(),Date.now()+20000,id).run();return out({ok:true})}

 // Limit anonymous registrations per network without retaining the raw IP address.
 const ip=request.headers.get('cf-connecting-ip');if(!ip)return out({error:'Unavailable'},403);
 const bucket=Math.floor(Date.now()/3600000);const network=await hash(`${env.VAPID_PRIVATE}:${ip}`);
 const rate=await env.DB.prepare('INSERT INTO rate_limits(network,bucket,count) VALUES(?,?,1) ON CONFLICT(network,bucket) DO UPDATE SET count=count+1 RETURNING count').bind(network,bucket).first<{count:number}>();
 if((rate?.count||0)>120)return out({error:'Please try again later.'},429);
 const p=preferences(d?.preferences);let sub:any;
 if(path==='/subscribe-android'){
  if(!env.FCM_PROJECT_ID||!env.FCM_CLIENT_EMAIL||!env.FCM_PRIVATE_KEY)return out({error:'Android alerts unavailable'},503);
  const registration=d?.registration;if(typeof registration!=='string'||registration.length<20||registration.length>2048||!/^[A-Za-z0-9_:\-.]+$/.test(registration))return out({error:'Invalid subscription'},400);
  sub={type:'fcm',registration,endpoint:`fcm:${registration}`};
 }else{
  sub=d?.subscription;if(!sub||typeof sub.endpoint!=='string'||sub.endpoint.length>2000||!allowedEndpoint(sub.endpoint)||typeof sub.keys?.p256dh!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(sub.keys.p256dh)||typeof sub.keys?.auth!=='string'||!/^[A-Za-z0-9_-]{22}$/.test(sub.keys.auth))return out({error:'Invalid subscription'},400);
  sub={endpoint:sub.endpoint,keys:sub.keys,expirationTime:sub.expirationTime||null};
 }
 if(!p)return out({error:'Invalid subscription'},400);
 const existing=await env.DB.prepare('SELECT id FROM subscriptions WHERE endpoint=?').bind(sub.endpoint).first<{id:string}>();if(existing&&existing.id!==id)return out({error:'This device is already registered.'},409);
 const count=await env.DB.prepare('SELECT COUNT(*) AS count FROM subscriptions').first<{count:number}>();if((count?.count||0)>=2000&&!existing)return out({error:'Registration limit reached.'},503);
 const pref=JSON.stringify(p);await env.DB.prepare(`INSERT INTO subscriptions(id,endpoint,subscription,preferences,snapshot,updated_at,last_test) VALUES(?,?,?,?, '{}',?,0) ON CONFLICT(id) DO UPDATE SET endpoint=excluded.endpoint,subscription=excluded.subscription,snapshot=CASE WHEN subscriptions.preferences=excluded.preferences THEN subscriptions.snapshot ELSE '{}' END,preferences=excluded.preferences,updated_at=excluded.updated_at`).bind(id,sub.endpoint,JSON.stringify(sub),pref,Date.now()).run();return out({ok:true});
}
async function scheduled(env:Env){
 const lock=await env.DB.prepare('UPDATE scheduler SET lock_until=? WHERE id=1 AND lock_until<?').bind(Date.now()+240000,Date.now()).run();if(!lock.meta.changes)return;
 try {
 if(new Date().getUTCMinutes()===0)await env.DB.prepare('DELETE FROM rate_limits WHERE bucket<?').bind(Math.floor(Date.now()/3600000)-24).run();
 const cursor=(await env.DB.prepare('SELECT cursor FROM scheduler WHERE id=1').first<{cursor:string}>())?.cursor||'';
 let rows=(await env.DB.prepare('SELECT id,subscription,preferences,snapshot,test_due FROM subscriptions WHERE test_due>0 AND test_due<=? ORDER BY test_due LIMIT 10').bind(Date.now()).all<Row>()).results;
 if(!rows.length)rows=(await env.DB.prepare('SELECT id,subscription,preferences,snapshot,test_due FROM subscriptions WHERE id>? ORDER BY id LIMIT 10').bind(cursor).all<Row>()).results;
 if(!rows.length)rows=(await env.DB.prepare('SELECT id,subscription,preferences,snapshot,test_due FROM subscriptions ORDER BY id LIMIT 10').all<Row>()).results;
 if(!rows.length)return;
 let matches:Match[]|null=null;try{const res=await fetch(`${ORIGIN}/api/sports`,{signal:AbortSignal.timeout(15000)});if(res.ok){const d:any=await res.json();if(Array.isArray(d.matches))matches=d.matches}}catch{}
 for(const row of rows){try{
  const prefs:Prefs=JSON.parse(row.preferences), old:any=JSON.parse(row.snapshot||'{}'), first=!old.initialized;const next:any={initialized:true,matches:{...(old.matches||{})},titles:{...old.titles}};const messages:{title:string;body:string;url:string}[]=[];const due=row.test_due>0&&row.test_due<=Date.now();if(due&&Date.now()-row.test_due<600000)messages.push({title:'Hub notifications',body:'Your alerts are ready.',url:'/settings'});
  if(matches){for(const m of matches.filter(m=>prefs.matches.includes(m.id)||prefs.leagues.includes(m.league)).slice(0,200)){const prev=old.matches?.[m.id];if(!first&&m.group==='live'&&(!prev||prev.group==='upcoming'))messages.push({title:`${m.home} vs ${m.away}`,body:`Match is live${m.score?` · ${m.score}`:''}`,url:'/matches'});else if(!first&&prev&&m.group==='live'&&m.score&&prev.score&&m.score!==prev.score)messages.push({title:`${m.home} vs ${m.away}`,body:`Score update · ${m.score}`,url:'/matches'});next.matches[m.id]={group:m.group,score:m.score}}}else next.matches=old.matches||{};
  next.matches=Object.fromEntries(Object.entries(next.matches).slice(-500));
  if(prefs.titles.length){try{const r=await fetch(`${ORIGIN}/api/updates`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids:prefs.titles}),signal:AbortSignal.timeout(15000)});if(r.ok){const d:any=await r.json();const today=new Date().toISOString().slice(0,10);for(const u of d.updates||[]){const signature=`${u.date}:${u.episode?.season||0}:${u.episode?.number||0}`;if(!first&&u.date===today&&old.titles?.[u.id]!==`sent:${signature}`){messages.push({title:u.title,body:u.episode?`Episode ${u.episode.number} is scheduled for today`:'Release date is today',url:'/my-list'});next.titles[u.id]=`sent:${signature}`}}}}catch{}}
  if(messages.length){const sub=JSON.parse(row.subscription);if(sub.type!=='fcm'&&!allowedEndpoint(sub.endpoint))continue;const m=messages.length===1?messages[0]:{title:'Hub updates',body:`${messages.length} updates for your followed content`,url:'/matches'};let res:Response;try{res=sub.type==='fcm'?await sendFcm(env,sub.registration,m):await push(env,sub,m)}catch(error){if(sub.type==='fcm'){const name=error instanceof Error?error.name:'';const message=error instanceof Error?error.message:'';const code=message==='FCM sender not configured'?'CONFIG':message==='Invalid FCM key'?'KEY_FORMAT':message==='FCM_KEY_IMPORT_FAILED'?'KEY_IMPORT':message==='FCM_JWT_SIGN_FAILED'?'JWT_SIGN':message==='FCM_TOKEN_TYPE_ERROR'?'TOKEN_TYPE':message==='FCM_TOKEN_TIMEOUT'?'TOKEN_TIMEOUT':message==='FCM_TOKEN_ABORT'?'TOKEN_ABORT':message==='FCM_TOKEN_OTHER'?'TOKEN_OTHER':message==='FCM authorization failed'?'AUTHORIZATION':message==='Invalid FCM authorization response'?'AUTH_RESPONSE':name==='DataError'?'KEY_IMPORT':name==='TimeoutError'?'TIMEOUT':'OTHER';console.warn(`FCM_SEND_FAILURE_${code}`)}continue}if(sub.type==='fcm'&&!res.ok){let reason='UNKNOWN';try{const failure:any=await res.clone().json();const details=Array.isArray(failure?.error?.details)?failure.error.details:[];if(details.some((x:any)=>x?.reason==='SERVICE_DISABLED')||/has not been used|not enabled|is disabled/i.test(failure?.error?.message||''))reason='SERVICE_DISABLED';else if(/cloudmessaging\.messages\.create|permission.*denied/i.test(failure?.error?.message||''))reason='IAM_PERMISSION';else if(failure?.error?.status==='PERMISSION_DENIED')reason='PERMISSION_DENIED';else if(failure?.error?.status==='INVALID_ARGUMENT')reason='INVALID_ARGUMENT';else if(failure?.error?.status==='NOT_FOUND')reason='NOT_FOUND'}catch{}console.warn(`FCM_SEND_STATUS_${res.status}_${reason}`)}let remove=false;
   if(sub.type==='fcm'&&res.status===404){try{const error:any=await res.clone().json();remove=Array.isArray(error?.error?.details)&&error.error.details.some((x:any)=>x?.['@type']==='type.googleapis.com/google.firebase.fcm.v1.FcmError'&&x.errorCode==='UNREGISTERED')}catch{}}
   else if(sub.type!=='fcm'&&(res.status===404||res.status===410))remove=true;
   if(remove){await env.DB.prepare('DELETE FROM subscriptions WHERE id=?').bind(row.id).run();continue}if(!res.ok)continue;}
  await env.DB.prepare('UPDATE subscriptions SET snapshot=?,test_due=CASE WHEN test_due=? THEN 0 ELSE test_due END WHERE id=? AND preferences=?').bind(JSON.stringify(next),due?row.test_due:-1,row.id,row.preferences).run();
 }catch{}}
 await env.DB.prepare('UPDATE scheduler SET cursor=? WHERE id=1').bind(rows[rows.length-1].id).run();
 } finally { await env.DB.prepare('UPDATE scheduler SET lock_until=0 WHERE id=1').run(); }
}
export default {fetch:handle,scheduled(_controller:ScheduledController,env:Env,ctx:ExecutionContext){ctx.waitUntil(scheduled(env))}};
