import {NextRequest,NextResponse} from 'next/server';
import {readJsonBody} from '@/lib/readJsonBody';
export const dynamic='force-dynamic';
const available=()=>!!(process.env.HUB_TESTER_SCRIPT_URL && process.env.HUB_TESTER_SCRIPT_SECRET);
export async function GET(){return NextResponse.json({available:available()},{headers:{'Cache-Control':'no-store'}})}
export async function POST(req:NextRequest){
 if(!available())return NextResponse.json({error:'Requests are not set up yet.'},{status:503});
 if(req.headers.get('origin')!==req.nextUrl.origin)return NextResponse.json({error:'Invalid request origin.'},{status:403});
 let data:{email?:unknown;consent?:unknown;website?:unknown};try{const body=await readJsonBody(req,2048);if(!body||typeof body!=='object'||Array.isArray(body))throw Error();data=body}catch(e){return NextResponse.json({error:e instanceof RangeError?'Request too large.':'Invalid request.'},{status:e instanceof RangeError?413:400})}
 if(data.website)return NextResponse.json({ok:true});
 const email=typeof data.email==='string'?data.email.trim():'';
 if(data.consent!==true||email.length>254||!/^[A-Za-z0-9.!#$%&\x27*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email))return NextResponse.json({error:'Please enter a valid email and agree to the request.'},{status:400});
 let url:URL;try{url=new URL(process.env.HUB_TESTER_SCRIPT_URL!);if(url.protocol!=='https:'||url.hostname!=='script.google.com'||!/^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname))throw Error()}catch{return NextResponse.json({error:'Request service is not configured correctly.'},{status:503})}
 try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,secret:process.env.HUB_TESTER_SCRIPT_SECRET}),cache:'no-store',signal:AbortSignal.timeout(15000)});const d=await r.json();if(!r.ok||d.ok!==true)return NextResponse.json({error:d.error==='busy'?'Too many requests. Please try again later.':'Could not send your request. Please try again later.'},{status:503});return NextResponse.json({ok:true},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({error:'Could not send your request. Please try again later.'},{status:503})}
}
