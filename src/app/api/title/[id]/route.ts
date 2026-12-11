import {NextRequest,NextResponse} from 'next/server';

// Read-only metadata, fixed upstream and strict numeric identifiers. Never accepts a URL.
export async function GET(_request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const {id}=await params;
  const anime=/^anilist-(\d{1,10})$/.exec(id);
  if(anime){
    const number=Number(anime[1]);
    if(number<1||number>2147483647)return NextResponse.json({error:'Unsupported title'}, {status:400});
    try {
      const response=await fetch('https://graphql.anilist.co',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({query:'query($id:Int!){Media(id:$id,type:ANIME){id title{english romaji} coverImage{large extraLarge} bannerImage isAdult description(asHtml:false) genres seasonYear averageScore}}',variables:{id:number}}),signal:AbortSignal.timeout(10000)});
      if(!response.ok)return NextResponse.json({error:'Metadata unavailable'}, {status:502});
      const data=(await response.json())?.data?.Media;
      if(!data)return NextResponse.json({error:'Metadata unavailable'}, {status:502});
      if(data.isAdult===true)return NextResponse.json({error:'Unsupported title'}, {status:404});
      const overview=typeof data.description==='string'?data.description.replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,'').slice(0,2000):'';
      const genres=Array.isArray(data.genres)?data.genres.filter((g:unknown):g is string=>typeof g==='string').slice(0,5).map((g:string)=>g.slice(0,60)):[];
      const year=typeof data.seasonYear==='number'&&data.seasonYear>=1900&&data.seasonYear<=2200?data.seasonYear:null;
      const score=typeof data.averageScore==='number'&&data.averageScore>0&&data.averageScore<=100?`${Math.round(data.averageScore)}%`:null;
      const title=typeof data.title?.english==='string'&&data.title.english.trim()?data.title.english:typeof data.title?.romaji==='string'&&data.title.romaji.trim()?data.title.romaji:'';
      const img=(value:unknown)=>{try{if(typeof value!=='string')return '';const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&(u.hostname==='anilist.co'||u.hostname.endsWith('.anilist.co'))?u.origin+u.pathname:''}catch{return ''}};
      const item=title&&data.isAdult===false&&data.id===number?{id,kind:'anime',title:title.trim().slice(0,160),subtitle:'Anime',posterUrl:img(data.coverImage?.extraLarge||data.coverImage?.large),backdropUrl:img(data.bannerImage),year,score}:null;
      return NextResponse.json({overview,genres,year,score,runtime:null,cast:[],item});
    }catch{return NextResponse.json({error:'Metadata unavailable'}, {status:502})}
  }
  const match=/^tmdb-(movie|tv|anime)-(\d{1,10})$/.exec(id);
  if(!match||Number(match[2])<1)return NextResponse.json({error:'Unsupported title'}, {status:400});
  const key=process.env.TMDB_API_KEY;
  if(!key)return NextResponse.json({error:'Metadata unavailable'}, {status:503});
  const type=match[1]==='movie'?'movie':'tv';
  try {
    const u=new URL(`https://api.themoviedb.org/3/${type}/${match[2]}`);u.searchParams.set('api_key',key);u.searchParams.set('append_to_response','credits,recommendations');
    const response=await fetch(u,{next:{revalidate:1800},signal:AbortSignal.timeout(10000)});
    if(response.status===404)return NextResponse.json({error:'Unsupported title'}, {status:404});
    if(!response.ok)return NextResponse.json({error:'Metadata unavailable'}, {status:502});
    const data=await response.json();
    if(data.adult===true)return NextResponse.json({error:'Unsupported title'}, {status:404});
    if(match[1]==='anime'&&(!Array.isArray(data.genres)||!data.genres.some((g:{id?:unknown})=>g?.id===16)||!Array.isArray(data.origin_country)||!data.origin_country.includes('JP')))return NextResponse.json({error:'Unsupported title'}, {status:404});
    const genres=Array.isArray(data.genres)?data.genres.map((g:{name?:unknown})=>g?.name).filter((v:unknown):v is string=>typeof v==='string').slice(0,5).map((v:string)=>v.slice(0,60)):[];
    const runtime=typeof data.runtime==='number'&&data.runtime>0&&data.runtime<10000?data.runtime:null;
    const date=type==='movie'?data.release_date:data.first_air_date;
    const year=typeof date==='string'&&/^\d{4}-/.test(date)?Number(date.slice(0,4)):null;
    const score=typeof data.vote_average==='number'&&data.vote_average>0&&data.vote_average<=10?`${Math.round(data.vote_average*10)}%`:null;
    const cast=Array.isArray(data.credits?.cast)?data.credits.cast.filter((x:{name?:unknown})=>typeof x?.name==='string').slice(0,8).map((x:{name:string})=>x.name.slice(0,100)):[];
    const seen=new Set<number>();
    const recommendations=(Array.isArray(data.recommendations?.results)?data.recommendations.results:[])
      .filter((x:{id?:unknown;adult?:boolean;media_type?:string;genre_ids?:unknown;origin_country?:unknown})=>{
        if(!Number.isSafeInteger(x.id)||Number(x.id)<1||Number(x.id)>9999999999||Number(x.id)===Number(match[2])||seen.has(Number(x.id))||x.adult===true||(x.media_type&&x.media_type!==type))return false;
        if(match[1]==='anime'&&(!Array.isArray(x.genre_ids)||!x.genre_ids.includes(16)||!Array.isArray(x.origin_country)||!x.origin_country.includes('JP')))return false;
        seen.add(Number(x.id));return true;
      }).slice(0,8).map((x:{id:number;title?:unknown;name?:unknown;poster_path?:unknown;backdrop_path?:unknown;release_date?:unknown;first_air_date?:unknown;vote_average?:unknown})=>{
        const title=type==='movie'?x.title:x.name;
        const image=(path:unknown)=>typeof path==='string'&&/^\/[a-zA-Z0-9_.-]+$/.test(path)?`https://image.tmdb.org/t/p/w500${path}`:'';
        const date=type==='movie'?x.release_date:x.first_air_date;
        const year=typeof date==='string'&&/^\d{4}-/.test(date)?Number(date.slice(0,4)):null;
        const score=typeof x.vote_average==='number'&&x.vote_average>0&&x.vote_average<=10?`${Math.round(x.vote_average*10)}%`:null;
        return {id:`tmdb-${match[1]}-${x.id}`,kind:match[1]==='movie'?'film':match[1]==='anime'?'anime':'series',title:typeof title==='string'&&title.trim()?title.slice(0,160):'Untitled',subtitle:match[1]==='movie'?'Film':match[1]==='anime'?'Japanese animation · TV':'Series',posterUrl:image(x.poster_path),backdropUrl:image(x.backdrop_path),trailerEmbedUrl:type==='movie'?`https://vidsrc.to/embed/movie/${x.id}`:`https://vidsrc.to/embed/tv/${x.id}/1/1`,year,score};
      });
    const image=(path:unknown)=>typeof path==='string'&&/^\/[a-zA-Z0-9_.-]+$/.test(path)?`https://image.tmdb.org/t/p/w500${path}`:'';
    const title=type==='movie'?data.title:data.name;
    const item=data.adult===false&&data.id===Number(match[2])&&typeof title==='string'&&title.trim()?{id,kind:match[1]==='movie'?'film':match[1]==='anime'?'anime':'series',title:title.trim().slice(0,160),subtitle:match[1]==='movie'?'Film':match[1]==='anime'?'Japanese animation · TV':'Series',posterUrl:image(data.poster_path),backdropUrl:image(data.backdrop_path),year,score}:null;
    return NextResponse.json({overview:typeof data.overview==='string'?data.overview.slice(0,2000):'',genres,runtime,year,score,cast,recommendations,item});
  } catch {return NextResponse.json({error:'Metadata unavailable'}, {status:502})}
}
