import {NextRequest,NextResponse} from 'next/server';

// Read-only metadata, fixed upstream and strict numeric identifiers. Never accepts a URL.
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const match=/^tmdb-(movie|tv|anime)-(\d{1,10})$/.exec(id);
  if(!match)return NextResponse.json({error:'Unsupported title'}, {status:400});
  const key=process.env.TMDB_API_KEY;
  if(!key)return NextResponse.json({error:'Metadata unavailable'}, {status:503});
  const type=match[1]==='movie'?'movie':'tv';
  try {
    const u=new URL(`https://api.themoviedb.org/3/${type}/${match[2]}`);u.searchParams.set('api_key',key);
    const response=await fetch(u,{next:{revalidate:1800},signal:AbortSignal.timeout(10000)});
    if(!response.ok)return NextResponse.json({error:'Metadata unavailable'}, {status:502});
    const data=await response.json();
    const genres=Array.isArray(data.genres)?data.genres.map((g:{name?:unknown})=>g?.name).filter((v:unknown):v is string=>typeof v==='string').slice(0,5).map((v:string)=>v.slice(0,60)):[];
    const runtime=typeof data.runtime==='number'&&data.runtime>0&&data.runtime<10000?data.runtime:null;
    return NextResponse.json({overview:typeof data.overview==='string'?data.overview.slice(0,2000):'',genres,runtime});
  } catch {return NextResponse.json({error:'Metadata unavailable'}, {status:502})}
}
