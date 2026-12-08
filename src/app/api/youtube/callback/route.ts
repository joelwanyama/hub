import { NextRequest, NextResponse } from "next/server";
import { createCipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import {validProfile,sessionName} from "@/lib/youtube-session";

export async function GET(req: NextRequest) {
  const { searchParams, origin } = new URL(req.url);
  const redirect = (status: string) => {
    const res = NextResponse.redirect(`${origin}/youtube-library?youtube_sync=${status}`);
    res.cookies.delete({name: 'hub_yt_state', path: '/api/youtube'});
    res.cookies.delete({name: 'hub_yt_profile', path: '/api/youtube'});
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
