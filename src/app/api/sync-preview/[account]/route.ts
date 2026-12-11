import {NextRequest,NextResponse} from 'next/server';
// Development-only adapter for the local integrated test harness. NEVER proxies hosted traffic.
export const runtime='nodejs';export const dynamic='force-dynamic';
const fail=(status:number)=>NextResponse.json({error:'Sync preview unavailable'},{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
async function handler(req:NextRequest,{params}:{params:Promise<{account:string}>}){
 if(process.env.NODE_ENV!=='development'||process.env.HUB_SYNC_PREVIEW_LOCAL!=='1')return fail(404);
 const {account}=await params;
 if(!/^[a-f0-9]{64}$/.test(account)||req.nextUrl.search||req.headers.get('host')!=='localhost:3114')return fail(403);
 const origin=req.headers.get('origin');if(origin&&origin!=='http://localhost:3114')return fail(403);
 if(req.method!=='GET'&&origin!=='http://localhost:3114')return fail(403);
 const invite=req.headers.get('x-hub-sync-invitation')||'',auth=req.headers.get('authorization')||'';
 if(!/^[a-f0-9]{64}$/.test(invite)||!/^Bearer [a-f0-9]{64}$/.test(auth))return fail(403);
 let body:string|undefined;
 if(req.method==='PUT'){
  if(req.headers.get('content-type')!=='application/json'||Number(req.headers.get('content-length')||0)>1_600_000)return fail(400);
  const reader=req.body?.getReader();if(!reader)return fail(400);const chunks:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1_600_000){await reader.cancel();return fail(400)}chunks.push(value)}
  const bytes=new Uint8Array(size);let at=0;for(const chunk of chunks){bytes.set(chunk,at);at+=chunk.length}try{body=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}catch{return fail(400)}
 }
 const headers:Record<string,string>={'Authorization':auth,'X-Hub-Sync-Invitation':invite,'Origin':'http://localhost:3118'};
 if(body!==undefined)headers['Content-Type']='application/json';const rev=req.headers.get('if-match');if(rev)headers['If-Match']=rev;
 try{const response=await fetch(`http://localhost:3118/api/sync-preview/${account}`,{method:req.method,headers,body,cache:'no-store',redirect:'manual'});return new NextResponse(await response.text(),{status:response.status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})}catch{return fail(503)}
}
export const GET=handler,PUT=handler,DELETE=handler;
