import {GET as googleCallback} from "@/app/api/google/callback/route";
import { NextRequest, NextResponse } from "next/server";
import { createCipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {issueAndroidTicket,validChallenge} from "@/lib/youtube-android-ticket";
import {validProfile,sessionName} from "@/lib/youtube-session";

export async function GET(req: NextRequest) {
  if(req.cookies.get("hub_google_state")?.value && req.cookies.get("hub_google_state")?.value===req.nextUrl.searchParams.get("state")) return googleCallback(req);
  const { searchParams, origin } = new URL(req.url);
  const redirect = (status: string) => {
    const res = NextResponse.redirect(`${origin}/youtube-library?youtube_sync=${status}`);
    res.cookies.delete({name: 'hub_yt_state', path: '/api/youtube'});
    res.cookies.delete({name: 'hub_yt_profile', path: '/api/youtube'});
    res.cookies.delete({name:'hub_yt_android',path:'/api/youtube'});
    return res;
  };
  const supplied = searchParams.get('state') || '';
  const expected = req.cookies.get('hub_yt_state')?.value || '';
  if (!expected || !supplied || Buffer.byteLength(expected) !== Buffer.byteLength(supplied) || !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))) return redirect('invalid_state');
  const profile=req.cookies.get('hub_yt_profile')?.value||'';
  if(!validProfile(profile))return redirect('profile_required');
  const code = searchParams.get('code');
  const clientId = process.env.GOOGLE_CLIENT_ID, secret = process.env.GOOGLE_CLIENT_SECRET;
  if (!code || !clientId || !secret) return redirect(searchParams.has('error') ? 'denied' : 'missing_config');
  try {
    const result = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'}, body: new URLSearchParams({code, client_id: clientId, client_secret: secret, redirect_uri: `${origin}/api/youtube/callback`, grant_type:'authorization_code'}), cache:'no-store' });
    const token = await result.json();
    if (!result.ok || typeof token.access_token !== 'string') return redirect('token_error');
    const challenge=req.cookies.get('hub_yt_android')?.value||'';
    if(challenge){
      if(!validChallenge(challenge))return redirect('invalid_state');
      const ticket=issueAndroidTicket(secret,profile,token.access_token,challenge);
      const href=`hub-preview://youtube-callback?ticket=${ticket}`;
      const html=`<!doctype html><html><head><meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Return to Hub</title></head><body style="background:#09090b;color:white;font:16px sans-serif;padding:2rem"><h1>Return to Hub</h1><p>Continue in the Hub app to finish connecting YouTube.</p><a style="color:#fff" href="${href}">Open Hub</a></body></html>`;
      const res=new NextResponse(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'",'X-Content-Type-Options':'nosniff'}});
      for(const name of ['hub_yt_state','hub_yt_profile','hub_yt_android'])res.cookies.delete({name,path:'/api/youtube'});
      return res;
    }
    const iv = randomBytes(12);
    const key = createHash('sha256').update(`hub-youtube-session:${secret}`).digest();
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(token.access_token, 'utf8'), cipher.final()]);
    const encrypted = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64url');
    const res = redirect('connected');
    res.cookies.set(sessionName(profile), encrypted, {httpOnly:true, secure: origin.startsWith('https:'), sameSite:'lax', path:'/api/youtube', maxAge: Math.min(Number(token.expires_in) || 3600, 3600)});
    return res;
  } catch { return redirect('error'); }
}
