import {NextRequest,NextResponse} from 'next/server';
import {timingSafeEqual} from 'node:crypto';
import {createAccountSession} from '@/lib/account-session';
import {issueAndroidTicket,validChallenge} from '@/lib/youtube-android-ticket';
import {ACCOUNT_PROFILE,identityName,validateIdentity} from '@/lib/google-identity';
export async function GET(req:NextRequest){
 const origin=req.nextUrl.origin;const clean=(r:NextResponse)=>{for(const name of ['hub_google_state','hub_google_profile','hub_google_android'])r.cookies.delete({name,path:'/api/youtube'});return r};
 const fail=()=>clean(NextResponse.redirect(`${origin}/?google=error`));
 const state=req.nextUrl.searchParams.get('state')||'',expected=req.cookies.get('hub_google_state')?.value||'',profile=req.cookies.get('hub_google_profile')?.value||'',challenge=req.cookies.get('hub_google_android')?.value||'',code=req.nextUrl.searchParams.get('code')||'',client=process.env.GOOGLE_CLIENT_ID,secret=process.env.GOOGLE_CLIENT_SECRET;
 if(!state||!expected||Buffer.byteLength(state)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(state),Buffer.from(expected))||profile!==ACCOUNT_PROFILE||!client||!secret||!code||challenge&&!validChallenge(challenge))return fail();
 try{
  const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:client,client_secret:secret,redirect_uri:`${origin}/api/youtube/callback`,grant_type:'authorization_code'}),cache:'no-store',redirect:'manual'});const token=await res.json();if(!res.ok||typeof token.access_token!=='string')return fail();
  const user=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{headers:{Authorization:`Bearer ${token.access_token}`},cache:'no-store',redirect:'manual'});const info=await user.json();const identity={sub:info.sub,name:typeof info.name==='string'?info.name.slice(0,100):'',email:info.email};if(!user.ok||info.email_verified!==true||!validateIdentity(identity))return fail();
  if(challenge){const ticket=issueAndroidTicket(`google:${secret}`,profile,JSON.stringify(identity),challenge);const href=`hub-preview://google-callback?ticket=${ticket}`;return clean(new NextResponse(`<!doctype html><html><head><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Return to Hub</title></head><body style="background:#09090b;color:white;font:16px sans-serif;padding:2rem"><h1>Return to Hub</h1><a style="color:white" href="${href}">Open Hub</a></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff'}}));}
  const out=clean(NextResponse.redirect(`${origin}/?google=connected`));out.cookies.set(identityName(profile),await createAccountSession(secret,identity),{httpOnly:true,secure:origin.startsWith('https:'),sameSite:'lax',path:'/',maxAge:86400});return out;
 }catch{return fail()}
}
