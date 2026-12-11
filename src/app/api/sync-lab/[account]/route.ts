import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';

// Explicitly ephemeral LOCAL DEVELOPMENT ONLY. Never a production authentication service.
export const runtime='nodejs';export const dynamic='force-dynamic';
type History={revision:string;epoch:string;sequence:number;digest:string};
type Entry={history:History[];auth:Buffer;revision:string;epoch:string;sequence:number;encrypted:string;expires:number;writes:number[]};
declare global {var hubSyncLab:Map<string,Entry>|undefined}
const MAX_BYTES=1_600_000,TTL=60*60*1000;
const reply=(body:unknown,status:number)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
function enabled(){return process.env.NODE_ENV==='development'&&process.env.HUB_SYNC_LAB==='1'}
function auth(req:NextRequest){const value=req.headers.get('authorization')||'';if(!/^Bearer [0-9a-f]{64}$/.test(value))return null;return createHash('sha256').update(value.slice(7),'ascii').digest()}
function validOrigin(req:NextRequest){const origin=req.headers.get('origin');if(!origin)return true;try{const parsed=new URL(origin);return (parsed.protocol==='http:'||parsed.protocol==='https:')&&parsed.host===req.headers.get('host')}catch{return false}}
function entries(){const map=globalThis.hubSyncLab??=new Map<string,Entry>();for(const [id,v] of map)if(v.expires<Date.now())map.delete(id);return map}
async function bodyText(req:NextRequest){if(Number(req.headers.get('content-length')||0)>MAX_BYTES)throw Error('too large');const reader=req.body?.getReader();if(!reader)throw Error('missing body');const chunks:Uint8Array[]=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES){await reader.cancel();throw Error('too large')}chunks.push(value)}const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.length}return new TextDecoder('utf-8',{fatal:true}).decode(all)}
async function forward(req:NextRequest,account:string,body?:string){
 try{const h:Record<string,string>={Authorization:req.headers.get('authorization')||'',Origin:'http://localhost:3114'};if(body!==undefined)h['Content-Type']='application/json';const match=req.headers.get('if-match');if(match)h['If-Match']=match;const r=await fetch(`http://127.0.0.1:3116/v1/vault/${account}`,{method:req.method,headers:h,body,cache:'no-store'});return new NextResponse(await r.text(),{status:r.status,headers:{'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'}})}catch{return reply({error:'Local persistent sync lab unavailable'},503)}
}
function authorized(entry:Entry,hash:Buffer){return entry.auth.length===hash.length&&timingSafeEqual(entry.auth,hash)}
export async function GET(req:NextRequest,{params}:{params:Promise<{account:string}>}){if(!enabled())return reply({error:'Not found'},404);const {account}=await params,hash=auth(req);if(!/^[0-9a-f]{64}$/.test(account)||!hash||!validOrigin(req))return reply({error:'Not found'},404);if(process.env.HUB_SYNC_LAB_BACKEND==='worker')return forward(req,account);const item=entries().get(account);if(!item||!authorized(item,hash))return reply({error:'Not found'},404);return reply({revision:item.revision,epoch:item.epoch,sequence:item.sequence,encrypted:item.encrypted,history:item.history||[]},200)}
export async function PUT(req:NextRequest,{params}:{params:Promise<{account:string}>}){
 if(!enabled())return reply({error:'Not found'},404);const {account}=await params,hash=auth(req);if(!/^[0-9a-f]{64}$/.test(account)||!hash||!validOrigin(req)||req.headers.get('content-type')!=='application/json')return reply({error:'Not found'},404);
 let text:string;try{text=await bodyText(req)}catch{return reply({error:'Invalid request'},400)}if(process.env.HUB_SYNC_LAB_BACKEND==='worker')return forward(req,account,text);let data:unknown;try{data=JSON.parse(text)}catch{return reply({error:'Invalid request'},400)}
 if(!data||typeof data!=='object')return reply({error:'Invalid request'},400);const d=data as Record<string,unknown>;if(!(d.expectedRevision===null||(typeof d.expectedRevision==='string'&&/^[0-9a-f]{32}$/.test(d.expectedRevision)))||typeof d.encrypted!=='string'||d.encrypted.length>1_500_000)return reply({error:'Invalid request'},400);
 try{const e=JSON.parse(d.encrypted);if(e?.format!=='hub-encrypted-transfer'||e?.version!==1||e?.cipher!=='AES-256-GCM'||typeof e?.data!=='string')throw Error('invalid')}catch{return reply({error:'Encrypted transfer required'},400)}
 // Everything after the await is synchronous: check + replace is atomic within this one Node process.
 const map=entries(),current=map.get(account);if(current&&!authorized(current,hash))return reply({error:'Not found'},404);if(!current&&map.size>=30)return reply({error:'Lab capacity reached'},429);if(d.expectedRevision!==(current?.revision||null))return reply({error:'Conflict'},409);
 const now=Date.now(),writes=(current?.writes||[]).filter(t=>now-t<60_000);if(writes.length>=30)return reply({error:'Rate limited'},429);writes.push(now);const revision=randomBytes(16).toString('hex'),epoch=current?.epoch||randomBytes(16).toString('hex'),sequence=(current?.sequence||0)+1;const digest=createHash('sha256').update(d.encrypted,'utf8').digest('hex'),history=[...(current?.history||[]),{revision,epoch,sequence,digest}].slice(-16);map.set(account,{auth:hash,revision,epoch,sequence,encrypted:d.encrypted,expires:now+TTL,writes,history});return reply({revision,epoch,sequence},200);
}

export async function DELETE(req:NextRequest,{params}:{params:Promise<{account:string}>}){
 if(!enabled())return reply({error:'Not found'},404);const {account}=await params,hash=auth(req);if(!/^[0-9a-f]{64}$/.test(account)||!hash||!validOrigin(req))return reply({error:'Not found'},404);
 const expected=req.headers.get('if-match');if(!expected||!/^[0-9a-f]{32}$/.test(expected))return reply({error:'Revision required'},400);if(process.env.HUB_SYNC_LAB_BACKEND==='worker')return forward(req,account);
 const map=entries(),item=map.get(account);if(!item||!authorized(item,hash))return reply({error:'Not found'},404);if(item.revision!==expected)return reply({error:'Conflict'},409);map.delete(account);return reply({deleted:true},200);
}
