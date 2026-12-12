import {NextRequest,NextResponse} from 'next/server';
import {lyricsQuery,lyricsScore,similarity} from '@/lib/lyricsMatch';
const headers={'Cache-Control':'private, no-store'};
const ua={'User-Agent':'Hub/1.0 (+https://hub-cloudflare.hub-2d4.workers.dev)'};
type Result={trackName?:unknown;artistName?:unknown;albumName?:unknown;duration?:unknown;instrumental?:unknown;syncedLyrics?:unknown;plainLyrics?:unknown};
function shaped(d:Result){const str=(v:unknown,max:number)=>typeof v==='string'?v.slice(0,max):'';return {track:str(d.trackName,160),artist:str(d.artistName,160),album:str(d.albumName,160),duration:typeof d.duration==='number'&&Number.isFinite(d.duration)?d.duration:null,instrumental:d.instrumental===true,syncedLyrics:str(d.syncedLyrics,100000),plainLyrics:str(d.plainLyrics,100000)}}
function response(d:Result){return NextResponse.json(shaped(d),{headers})}
export async function GET(req:NextRequest){
 const rawTitle=(req.nextUrl.searchParams.get('title')||'').trim(),rawArtist=(req.nextUrl.searchParams.get('artist')||'').trim();
 if(!rawTitle||!rawArtist||rawTitle.length>120||rawArtist.length>120)return NextResponse.json({error:'Enter a track and artist, each up to 120 characters.'},{status:400,headers});
 const q=lyricsQuery(rawTitle,rawArtist);if(!q.title||!q.artist)return NextResponse.json({error:'Enter a track and artist.'},{status:400,headers});
 try{
  const params=new URLSearchParams({track_name:q.title,artist_name:q.artist});
  const exact=await fetch(`https://lrclib.net/api/get?${params}`,{headers:ua,cache:'no-store',signal:AbortSignal.timeout(10000)});
  if(exact.ok){const d=await exact.json() as Result;if(d.syncedLyrics||d.plainLyrics||d.instrumental===true)return response(d)}
  if(exact.status===429)return NextResponse.json({error:'Lyrics service is busy. Try again later.'},{status:429,headers});
  let searched=false;const possible:Result[]=[];
  for(const search of [params,new URLSearchParams({q:`${q.artist} ${q.title}`}),new URLSearchParams({q:q.title})]){
   const r=await fetch(`https://lrclib.net/api/search?${search}`,{headers:ua,cache:'no-store',signal:AbortSignal.timeout(10000)});
   if(r.status===429)return NextResponse.json({error:'Lyrics service is busy. Try again later.'},{status:429,headers});if(!r.ok)continue;searched=true;
   const data:unknown=await r.json();if(!Array.isArray(data))continue;
   const ranked=(data.slice(0,100) as Result[]).filter(x=>x&&typeof x==='object'&&(x.syncedLyrics||x.plainLyrics)).map(x=>({item:x,score:lyricsScore(q,x)})).filter(x=>x.score>=.72).sort((a,b)=>b.score-a.score||Number(!!b.item.syncedLyrics)-Number(!!a.item.syncedLyrics));
   if(ranked.length)return response(ranked[0].item);
   for(const candidate of (data.slice(0,100) as Result[])){if(candidate&&typeof candidate==='object'&&typeof candidate.trackName==='string'&&typeof candidate.artistName==='string'&&(candidate.syncedLyrics||candidate.plainLyrics)&&similarity(q.title,candidate.trackName)>=.55&&!possible.some(p=>p.trackName===candidate.trackName&&p.artistName===candidate.artistName))possible.push(candidate)}
  }
  if(possible.length)return NextResponse.json({candidates:possible.slice(0,5).map(shaped)},{headers});
  if(!searched)return NextResponse.json({error:'Lyrics service is unavailable. Try again.'},{status:502,headers});
  return NextResponse.json({error:'No matching lyrics found. Edit the track and artist to try again.'},{status:404,headers});
 }catch{return NextResponse.json({error:'Lyrics service is unavailable. Try again.'},{status:502,headers})}
}
