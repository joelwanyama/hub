import { NextRequest, NextResponse } from 'next/server';
import { createDecipheriv, createHash } from 'node:crypto';
import {validProfile,sessionName} from '@/lib/youtube-session';
const noStore={'Cache-Control':'no-store'};
export async function GET(req: NextRequest) {
  const profile=req.headers.get('x-hub-profile')||'';
  if(!validProfile(profile)) return NextResponse.json({connected:false},{status:401,headers:noStore});
  const secret=process.env.GOOGLE_CLIENT_SECRET, cookie=req.cookies.get(sessionName(profile))?.value;
  if(!secret||!cookie)return NextResponse.json({connected:false},{status:401,headers:noStore});
  try {
    const bytes=Buffer.from(cookie,'base64url'); const decipher=createDecipheriv('aes-256-gcm',createHash('sha256').update(`hub-youtube-session:${secret}`).digest(),bytes.subarray(0,12));
    decipher.setAuthTag(bytes.subarray(12,28)); const token=Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]).toString('utf8');
    const p=req.nextUrl.searchParams; const section=p.get('section'); const page=p.get('page')||'';
    if(page && (page.length>1000||!/^[\w=-]+$/.test(page)))return NextResponse.json({error:'Invalid page token'},{status:400,headers:noStore});
    async function get(endpoint:string){const r=await fetch(`https://www.googleapis.com/youtube/v3/${endpoint}`,{headers:{Authorization:`Bearer ${token}`},cache:'no-store'});const d=await r.json();return r.ok?{items:d.items||[],nextPageToken:d.nextPageToken||null}:{items:[],unauthorized:r.status===401,error:d.error?.message||'YouTube request failed'};}
    const defs:Record<string,string>={playlists:'playlists?part=snippet,contentDetails,status&mine=true&maxResults=50',likes:'videos?part=snippet&myRating=like&maxResults=50',subscriptions:'subscriptions?part=snippet&mine=true&maxResults=50'};
    if(section){let endpoint=defs[section];
      if(section==='items'){const id=p.get('id')||'';if(!/^[\w-]{1,160}$/.test(id))return NextResponse.json({error:'Invalid playlist'},{status:400,headers:noStore});endpoint=`playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(id)}`;}
      if(section==='channelVideos'){
        const id=p.get('id')||'';
        if(!/^UC[\w-]{22}$/.test(id))return NextResponse.json({error:'Invalid channel'},{status:400,headers:noStore});
        const channel=await get(`channels?part=contentDetails&id=${encodeURIComponent(id)}`);
        if(channel.unauthorized)return NextResponse.json({connected:false,error:'Your YouTube session expired. Please connect again.'},{status:401,headers:noStore});
        if(channel.error)return NextResponse.json({items:[],error:channel.error},{headers:noStore});
        const uploads=channel.items[0]?.contentDetails?.relatedPlaylists?.uploads;
        if(!uploads||! /^[\w-]{1,160}$/.test(uploads))return NextResponse.json({items:[],error:'This channel has no public uploads available.'},{headers:noStore});
        endpoint=`playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${encodeURIComponent(uploads)}`;
      }
      if(section==='search'){const q=(p.get('q')||'').trim().slice(0,100);if(!q)return NextResponse.json({error:'Missing search'},{status:400,headers:noStore});endpoint=`search?part=snippet&type=playlist&maxResults=20&q=${encodeURIComponent(q+' playlist mix')}`;}
      if(!endpoint)return NextResponse.json({error:'Invalid section'},{status:400,headers:noStore});
      const result=await get(endpoint+(page?`&pageToken=${encodeURIComponent(page)}`:''));if(result.unauthorized)return NextResponse.json({connected:false,error:'Your YouTube session expired. Please connect again.'},{status:401,headers:noStore});return NextResponse.json(result,{headers:noStore});
    }
    const [playlists,likes,subscriptions]=await Promise.all(Object.values(defs).map(get));
    if([playlists,likes,subscriptions].some(r=>r.unauthorized))return NextResponse.json({connected:false,error:'Your YouTube session expired. Please connect again.'},{status:401,headers:noStore});
    return NextResponse.json({connected:true,playlists,likes,subscriptions},{headers:noStore});
  } catch{return NextResponse.json({connected:false,error:'Session expired. Please connect again.'},{status:401,headers:noStore});}
}
export async function DELETE(req:NextRequest){const profile=req.headers.get('x-hub-profile')||'';const res=NextResponse.json({connected:false},{headers:noStore});if(validProfile(profile))res.cookies.delete({name:sessionName(profile),path:'/api/youtube'});return res;}
