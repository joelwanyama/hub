import {NextRequest,NextResponse} from 'next/server';

// Read-only metadata, fixed upstream and strict numeric identifiers. Never accepts a URL.
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const anime=/^anilist-(\d{1,10})$/.exec(id);
  if(anime){
    const number=Number(anime[1]);
    if(number<1||number>2147483647)return NextResponse.json({error:'Unsupported title'}, {status:400});
    try {
      const response=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({query:'query($id:Int!){Media(id:$id,type:ANIME){description(asHtml:false) genres seasonYear averageScore}}',variables:{id:number}}),signal:AbortSignal.timeout(10000)});
      if(!response.ok)return NextResponse.json({error:'Metadata unavailable'}, {status:502});
      const data=(await response.json())?.data?.Media;
      if(!data)return NextResponse.json({error:'Metadata unavailable'}, {status:502});
      const overview=typeof data.description==='string'?data.description.replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'').slice(0,2000):'';
      const genres=Array.isArray(data.genres)?data.genres.filter((g:unknown):g is string=>typeof g==='string').slice(0,5).map((g:string)=>g.slice(0,60)):[];
      const year=typeof data.seasonYear==='number'&&data.seasonYear>=1900&&data.seasonYear<=2200?data.seasonYear:null;
      const score=typeof data.averageScore==='number'&&data.averageScore>0&&data.averageScore<=100?`${Math.round(data.averageScore)}%`:null;
      return NextResponse.json({overview,genres,year,score,runtime:null,cast:[]});
    }catch{return NextResponse.json({error:'Metadata unavailable'}, {status:502})}
  }
  const match=/^tmdb-(movie|tv|anime)-(\d{1,10})$/.exec(id);
  if(!match)return NextResponse.json({error:'Unsupported title'}, {status:400});
  const key=process.env.TMDB_API_KEY;
  if(!key)return NextResponse.json({error:'Metadata unavailable'}, {status:503});
  const type=match[1]==='movie'?'movie':'tv';
  try {
    const u=new URL(`https://api.themoviedb.org/3/${type}/${match[2]}`);u.searchParams.set('api_key',key);u.searchParams.set('append_to_response','credits');
    const response=await fetch(u,{next:{revalidate:1800},signal:AbortSignal.timeout(10000)});
    if(!response.ok)return NextResponse.json({error:'Metadata unavailable'}, {status:502});
    const data=await response.json();
    const genres=Array.isArray(data.genres)?data.genres.map((g:{name?:unknown})=>g?.name).filter((v:unknown):v is string=>typeof v==='string').slice(0,5).map((v:string)=>v.slice(0,60)):[];
    const runtime=typeof data.runtime==='number'&&data.runtime>0&&data.runtime<10000?data.runtime:null;
    const date=type==='movie'?data.release_date:data.first_air_date;
    const year=typeof date==='string'&&/^\d{4}-/.test(date)?Number(date.slice(0,4)):null;
    const score=typeof data.vote_average==='number'&&data.vote_average>0&&data.vote_average<=10?`${Math.round(data.vote_average*10)}%`:null;
    const cast=Array.isArray(data.credits?.cast)?data.credits.cast.filter((x:{name?:unknown})=>typeof x?.name==='string').slice(0,8).map((x:{name:string})=>x.name.slice(0,100)):[];
    return NextResponse.json({overview:typeof data.overview==='string'?data.overview.slice(0,2000):'',genres,runtime,year,score,cast});
  } catch {return NextResponse.json({error:'Metadata unavailable'}, {status:502})}
}
