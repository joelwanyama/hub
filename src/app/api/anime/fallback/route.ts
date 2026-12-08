import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  const title = (req.nextUrl.searchParams.get('title') || '').trim().slice(0, 100);
  if (!title) return NextResponse.json({error:'Title is required.'}, {status:400});
  const key = process.env.TMDB_API_KEY;
  if (!key) return NextResponse.json({error:'The catalogue search is not configured.'}, {status:503});
  try {
    const queries = ['tv','movie'].map(async type => {
      const url = new URL(`https://api.themoviedb.org/3/search/${type}`);
      url.searchParams.set('api_key',key); url.searchParams.set('query',title); url.searchParams.set('include_adult','false');
      const res = await fetch(url, {next:{revalidate:3600},signal:AbortSignal.timeout(12000)});
      if (!res.ok) throw new Error('Catalogue search failed');
      const data = await res.json();
      return (data.results || []).slice(0,8).map((v:{id:number;name?:string;title?:string;first_air_date?:string;release_date?:string})=>({id:v.id, type, title:v.name || v.title || 'Untitled', year:(v.first_air_date || v.release_date || '').slice(0,4)}));
    });
    const results=(await Promise.all(queries)).flat().filter(x=>Number.isSafeInteger(x.id) && x.id>0);
    return NextResponse.json({results});
  } catch {return NextResponse.json({error:'Catalogue search is temporarily unavailable.'},{status:502});}
}
