import {NextRequest,NextResponse} from 'next/server';
import {readJsonBody} from '@/lib/readJsonBody';
export async function POST(req:NextRequest){
 const key=process.env.TMDB_API_KEY;if(!key)return NextResponse.json({updates:[]},{status:503});
 let raw:unknown;try{raw=await readJsonBody(req,16384)}catch(e){return NextResponse.json({updates:[]},{status:e instanceof RangeError?413:400})}
 const ids=Array.isArray((raw as {ids?:unknown})?.ids)?(raw as {ids:string[]}).ids:[];
 const safe=[...new Set(ids.filter((id:unknown):id is string=>typeof id==='string'&&/^tmdb-(movie|tv|anime)-\d{1,9}$/.test(id)))].slice(0,12);
 const results=await Promise.all(safe.map(async id=>{try{const [,kind,num]=id.split('-'),type=kind==='movie'?'movie':'tv';const u=new URL(`https://api.themoviedb.org/3/${type}/${num}`);u.searchParams.set('api_key',key);const r=await fetch(u,{next:{revalidate:3600},signal:AbortSignal.timeout(9000)});if(!r.ok)return null;const d=await r.json();const date=type==='movie'?d.release_date:(d.next_episode_to_air?.air_date||d.last_episode_to_air?.air_date);if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return null;const ep=d.next_episode_to_air||d.last_episode_to_air;return {id,date,title:d.title||d.name||'Title',kind:type,episode:ep?{season:ep.season_number,number:ep.episode_number,name:ep.name||''}:null};}catch{return null}}));
 return NextResponse.json({updates:results.filter(Boolean)},{headers:{'Cache-Control':'private, no-store'}})
}
