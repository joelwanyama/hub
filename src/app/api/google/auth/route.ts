import {NextRequest,NextResponse} from 'next/server';
import {randomBytes} from 'node:crypto';
import {ACCOUNT_PROFILE} from '@/lib/google-identity';
import {validChallenge} from '@/lib/youtube-android-ticket';
export async function GET(req:NextRequest){
 const p=req.nextUrl.searchParams,profile=ACCOUNT_PROFILE,challenge=p.get('android_challenge')||'',origin=req.nextUrl.origin,client=process.env.GOOGLE_CLIENT_ID;
 if(challenge&&!validChallenge(challenge)||!client||!process.env.GOOGLE_CLIENT_SECRET)return NextResponse.redirect(new URL('/settings?google=unavailable',req.url));
 const state=randomBytes(32).toString('base64url');const q=new URLSearchParams({client_id:client,redirect_uri:`${origin}/api/youtube/callback`,response_type:'code',scope:'openid email profile',state,prompt:'select_account'});
 const r=NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${q}`);const opt={httpOnly:true,secure:origin.startsWith('https:'),sameSite:'lax' as const,path:'/api/youtube',maxAge:600};r.cookies.set('hub_google_state',state,opt);r.cookies.set('hub_google_profile',profile,opt);if(challenge)r.cookies.set('hub_google_android',challenge,opt);else r.cookies.delete({name:'hub_google_android',path:'/api/youtube'});return r;
}
