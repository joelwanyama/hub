import { NextRequest, NextResponse } from 'next/server';
import { createDecipheriv, createHash } from 'node:crypto';

export async function GET(req: NextRequest) {
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const cookie = req.cookies.get('hub_yt_session')?.value;
  if (!secret || !cookie) return NextResponse.json({connected:false}, {status:401, headers:{'Cache-Control':'no-store'}});
  try {
    const bytes = Buffer.from(cookie, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', createHash('sha256').update(`hub-youtube-session:${secret}`).digest(), bytes.subarray(0,12));
    decipher.setAuthTag(bytes.subarray(12,28));
    const token = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8');
    const endpoints = [
      'playlists?part=snippet,contentDetails,status&mine=true&maxResults=25',
      'videos?part=snippet&myRating=like&maxResults=25',
      'subscriptions?part=snippet&mine=true&maxResults=25',
    ];
    const results = await Promise.all(endpoints.map(async (endpoint) => {
      const res = await fetch(`https://www.googleapis.com/youtube/v3/${endpoint}`, {headers:{Authorization:`Bearer ${token}`}, cache:'no-store'});
      const data = await res.json();
      return res.ok ? {items:data.items || []} : {items:[], unauthorized:res.status===401, error: data.error?.message || 'YouTube request failed'};
    }));
    if (results.some(r => r.unauthorized)) return NextResponse.json({connected:false,error:'Your YouTube session expired. Please connect again.'},{status:401,headers:{'Cache-Control':'no-store'}});
    return NextResponse.json({connected:true, playlists:results[0], likes:results[1], subscriptions:results[2]}, {headers:{'Cache-Control':'no-store'}});
  } catch {return NextResponse.json({connected:false, error:'Session expired. Please connect again.'}, {status:401,headers:{'Cache-Control':'no-store'}});}
}
export async function DELETE(req: NextRequest) {
  const res = NextResponse.json({connected:false}, {headers:{'Cache-Control':'no-store'}});
  res.cookies.delete({name:'hub_yt_session',path:'/api/youtube'});
  return res;
}
