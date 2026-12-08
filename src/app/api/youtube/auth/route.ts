import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import {validProfile} from "@/lib/youtube-session";

export async function GET(req: NextRequest) {
  const profile=req.nextUrl.searchParams.get("profile")||"";
  if(!validProfile(profile)) return NextResponse.redirect(new URL("/youtube-library?youtube_sync=profile_required",req.url));
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) return NextResponse.redirect(new URL('/youtube-library?youtube_sync=missing_config', req.url));
  const origin = new URL(req.url).origin;
  const state = randomBytes(32).toString('base64url');
  const params = new URLSearchParams({ client_id: clientId, redirect_uri: `${origin}/api/youtube/callback`, response_type: 'code', scope: 'https://www.googleapis.com/auth/youtube.readonly', state, prompt: 'select_account' });
  const response = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  response.cookies.set('hub_yt_state', state, { httpOnly: true, secure: origin.startsWith('https:'), sameSite: 'lax', path: '/api/youtube', maxAge: 600 });
  response.cookies.set('hub_yt_profile', profile, { httpOnly:true, secure:origin.startsWith('https:'), sameSite:'lax', path:'/api/youtube', maxAge:600 });
  return response;
}
