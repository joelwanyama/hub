import {NextRequest,NextResponse} from 'next/server';
const headers={'Cache-Control':'private, no-store'};
export async function GET(req:NextRequest){
 const title=(req.nextUrl.searchParams.get('title')||'').trim(),artist=(req.nextUrl.searchParams.get('artist')||'').trim();
 if(!title||!artist||title.length>120||artist.length>120)return NextResponse.json({error:'Enter a track and artist, each up to 120 characters.'},{status:400,headers});
 try{
  const params=new URLSearchParams({track_name:title,artist_name:artist});
  const r=await fetch(`https://lrclib.net/api/get?${params}`,{headers:{'User-Agent':'Hub/1.0 (+https://hub-cloudflare.hub-2d4.workers.dev)'},cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(r.status===404)return NextResponse.json({error:'No exact match found. Try editing the title and artist.'},{status:404,headers});
  if(!r.ok)return NextResponse.json({error:r.status===429?'Lyrics service is busy. Try again later.':'Lyrics service is unavailable.'},{status:r.status===429?429:502,headers});
  const d=await r.json();const str=(v:unknown,max:number)=>typeof v==='string'?v.slice(0,max):'';
  return NextResponse.json({track:str(d.trackName,160),artist:str(d.artistName,160),album:str(d.albumName,160),duration:typeof d.duration==='number'&&Number.isFinite(d.duration)?d.duration:null,instrumental:d.instrumental===true,syncedLyrics:str(d.syncedLyrics,100000),plainLyrics:str(d.plainLyrics,100000)},{headers});
 }catch{return NextResponse.json({error:'Lyrics service is unavailable. Try again.'},{status:502,headers})}
}
