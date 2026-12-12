import {NextRequest,NextResponse} from 'next/server';
import {createCipheriv,createHash,randomBytes} from 'node:crypto';
import {redeemAndroidTicket} from '@/lib/youtube-android-ticket';
import {sessionName} from '@/lib/youtube-session';
export async function POST(req:NextRequest){
 const origin=new URL(req.url).origin;
 const done=(status:string)=>NextResponse.redirect(`${origin}/youtube-library?youtube_sync=${status}`,{status:303,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
 const secret=process.env.GOOGLE_CLIENT_SECRET;if(!secret)return done('missing_config');
 try{
  if(Number(req.headers.get('content-length')||0)>15000)return done('error');
  const body=await req.text();if(body.length>15000)return done('error');
  const p=new URLSearchParams(body);const {profile,token}=redeemAndroidTicket(secret,p.get('ticket')||'',p.get('verifier')||'');
  const iv=randomBytes(12),key=createHash('sha256').update(`hub-youtube-session:${secret}`).digest(),cipher=createCipheriv('aes-256-gcm',key,iv);
  const ciphertext=Buffer.concat([cipher.update(token,'utf8'),cipher.final()]);const encrypted=Buffer.concat([iv,cipher.getAuthTag(),ciphertext]).toString('base64url');
  const res=done('connected');res.cookies.set(sessionName(profile),encrypted,{httpOnly:true,secure:origin.startsWith('https:'),sameSite:'lax',path:'/api/youtube',maxAge:3600});return res;
 }catch{return done('error')}
}
