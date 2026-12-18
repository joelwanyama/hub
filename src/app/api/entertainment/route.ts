import { NextRequest, NextResponse } from "next/server";
import {buildTmdbRequest, parseReleaseYear} from "@/lib/tmdbQuery";

export interface EntertainmentItem {
  id: string;
  kind: "anime" | "series" | "film";
  title: string;
  subtitle: string;
  posterUrl: string;
  backdropUrl: string;
  trailerEmbedUrl: string | null;
  year: number | null;
  score: string | null;
  releaseDate?: string;
  overview?: string;
}

async function fetchAniListTrending(genre:string, search:string, page=1): Promise<EntertainmentItem[]> {
  const query = `
    query($genre: String, $search: String, $page: Int) {
      Page(page: $page, perPage: 30) {
        media(type: ANIME, sort: TRENDING_DESC, genre: $genre, search: $search) {
          id
          title { english romaji }
          seasonYear
          averageScore
          coverImage { large extraLarge }
          bannerImage
          trailer { id site }
          genres
          description(asHtml: false)
        }
      }
    }
  `;

  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query, variables: {genre:genre || null, search:search || null, page} }),
    next: { revalidate: 1800 },
  });

  if (!res.ok) return [];
  const json = await res.json();
  const list = json?.data?.Page?.media ?? [];
  return list.map((m: Record<string, unknown>) => {
    const titleObj = m.title as { english?: string; romaji?: string } | undefined;
    const cover = m.coverImage as { large?: string; extraLarge?: string } | undefined;
    const trailer = m.trailer as { id?: string; site?: string } | undefined;
    const genres = Array.isArray(m.genres) ? (m.genres as string[]).slice(0, 2).join(" · ") : "Anime";
    return {
      id: `anilist-${m.id}`,
      kind: "anime",
      title: titleObj?.english || titleObj?.romaji || "Anime",
      subtitle: genres,
      overview: typeof m.description === "string" ? m.description.slice(0,2000) : "",
      posterUrl: cover?.extraLarge || cover?.large || "",
      backdropUrl: (m.bannerImage as string) || cover?.extraLarge || "",
      trailerEmbedUrl:
        `https://vidsrc.cc/v2/embed/anime/ani${m.id}/1/sub`,
      year: (m.seasonYear as number) ?? null,
      score: m.averageScore ? `${m.averageScore}%` : null,
    };
  });
}

async function fetchTmdbResult(type: "movie" | "tv", genre:string, search:string, homeCycle:number|null=null, year:number|null=null, page?:number): Promise<{items:EntertainmentItem[];hasMore:boolean;limitReached:boolean}> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) {if(page!==undefined)throw Error("Catalogue unavailable");return {items:[],hasMore:false,limitReached:false}}

  const {endpoint,params}=buildTmdbRequest(type,apiKey,genre,search,homeCycle,year);
  if(page!==undefined)params.set("page",String(page));
  const res = await fetch(`https://api.themoviedb.org/3/${endpoint}?${params}`, { next: { revalidate: 1800 },signal:AbortSignal.timeout(10000) });
  if (!res.ok) {if(page!==undefined)throw Error("Catalogue unavailable");return {items:[],hasMore:false,limitReached:false}}
  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  const items:EntertainmentItem[]=results.slice(0, 24).map((item: Record<string, unknown>) => ({
    id: `tmdb-${type}-${item.id}`,
    kind: type === "movie" ? "film" : "series",
    title: (item.title as string) || (item.name as string) || "Untitled",
    subtitle: search ? (type === "movie" ? "Film" : "Series") : (type === "movie" ? "Trending Film" : "Trending Series"),
    overview: typeof item.overview === "string" ? item.overview.slice(0,2000) : "",
    posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w780${item.poster_path}` : "",
    backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w1280${item.backdrop_path}` : "",
    trailerEmbedUrl:
      type === "movie"
        ? `https://vidsrc.to/embed/movie/${item.id}`
        : `https://vidsrc.to/embed/tv/${item.id}/1/1`,
    year: typeof (type === "movie" ? item.release_date : item.first_air_date) === "string" ? Number(String(type === "movie" ? item.release_date : item.first_air_date).slice(0,4)) || null : null,
    releaseDate: typeof (type === "movie" ? item.release_date : item.first_air_date) === "string" ? String(type === "movie" ? item.release_date : item.first_air_date) : '',
    score: typeof item.vote_average === "number" ? `${Math.round(item.vote_average * 10)}%` : null,
  }));
  const total=Number.isInteger(json.total_pages)&&json.total_pages>0?json.total_pages:0;
  return {items,hasMore:page!==undefined&&page<20&&page<total,limitReached:page===20&&total>20};
}
async function fetchTmdb(type:"movie"|"tv",genre:string,search:string,homeCycle:number|null=null,year:number|null=null):Promise<EntertainmentItem[]>{return (await fetchTmdbResult(type,genre,search,homeCycle,year)).items}

// Metadata fallback only: TMDB's Japanese TV animation is not a complete anime catalogue.
async function fetchTmdbAnime(filter: string, page=1, titleSearch=false): Promise<EntertainmentItem[]> {
  const key=process.env.TMDB_API_KEY;
  if (!key) return [];
  const genres: Record<string,string> = {Action:'10759', Fantasy:'10765', 'Sci-Fi':'10765'};
  const isGenre=!titleSearch&&['Action','Fantasy','Romance','Sci-Fi','Slice of Life'].includes(filter);
  // Avoid presenting an unrelated genre as an exact match.
  if (isGenre && !genres[filter]) return [];
  const params=new URLSearchParams({api_key:key,with_genres:genres[filter]?`16,${genres[filter]}`:'16',with_origin_country:'JP',sort_by:'popularity.desc',include_adult:'false',page:String(page)});
  const endpoint=filter && !isGenre?'search/tv':'discover/tv';
  if(endpoint==='search/tv') params.set('query',filter);
  const response=await fetch(`https://api.themoviedb.org/3/${endpoint}?${params}`,{next:{revalidate:1800},signal:AbortSignal.timeout(10000)});
  if(!response.ok) return [];
  const data=await response.json();
  const results=Array.isArray(data.results)?data.results:[];
  return results.filter((x:{genre_ids?:number[];origin_country?:string[]})=>endpoint!=='search/tv'||(x.genre_ids?.includes(16)&&x.origin_country?.includes('JP'))).slice(0,24).map((item:Record<string,unknown>)=>({
    id:`tmdb-anime-${item.id}`,kind:'anime',title:(item.name as string)||'Anime',subtitle:'Japanese animation · TV',overview:typeof item.overview==='string'?item.overview.slice(0,2000):'',
    posterUrl:item.poster_path?`https://image.tmdb.org/t/p/w780${item.poster_path}`:'',backdropUrl:item.backdrop_path?`https://image.tmdb.org/t/p/w1280${item.backdrop_path}`:'',
    trailerEmbedUrl:`https://vidsrc.to/embed/tv/${item.id}/1/1`,year:null,score:typeof item.vote_average==='number'?`${Math.round(item.vote_average*10)}%`:null,
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "anime";

  const rawCycle=searchParams.get('homeCycle');
  const homeCycle=rawCycle!==null&&/^[0-5]$/.test(rawCycle)?Number(rawCycle):null;
  const filter=(searchParams.get('filter')||'').trim().slice(0,80);
  const titleSearch=searchParams.get('search')==='1';
  const rawPage=searchParams.get('page');
  if(rawPage!==null&&(!/^(?:[1-9]|1[0-9]|20)$/.test(rawPage)||!['films','series'].includes(category)||rawCycle!==null))return NextResponse.json({error:'Invalid or unsupported page'}, {status:400});
  const animeGenres:Record<string,string>={'Action':'Action','Fantasy':'Fantasy','Romance':'Romance','Sci-Fi':'Sci-Fi','Slice of Life':'Slice of Life'};
  if (category === "anime") {
    let items:EntertainmentItem[]=[];
    try { items = await fetchAniListTrending(titleSearch?'':(animeGenres[filter]||''),titleSearch?filter:(animeGenres[filter]?'':filter), homeCycle===null?1:(homeCycle%3)+1); } catch { /* Try the separate metadata fallback below. */ }
    if(items.length) return NextResponse.json({ category, source: "anilist", items });
    try {
      const fallback=await fetchTmdbAnime(filter,homeCycle===null?1:(homeCycle%3)+1,titleSearch);
      return NextResponse.json({ category, source: fallback.length?'tmdb-anime-fallback':'none', items:fallback, note:'AniList is unavailable or returned no results. Showing available Japanese TV animation from TMDB where possible.' });
    } catch { return NextResponse.json({category,source:'none',items:[],note:'Anime metadata is temporarily unavailable.'}); }
  }

  const type = category === "films" ? "movie" : "tv";
  const filmGenres:Record<string,string>={'Action':'28','Sci-Fi':'878','Thriller':'53','Comedy':'35','Animation':'16'};
  const tvGenres:Record<string,string>={'Crime & Mystery':'80','Drama':'18','Sci-Fi':'10765','Comedy':'35','Docuseries':'99'};
  const genres=type==='movie'?filmGenres:tvGenres;
  const rawYear=searchParams.get('year');
  const year=parseReleaseYear(rawYear);
  if (rawYear !== null && year === null) return NextResponse.json({error:'Invalid year'}, {status:400});
  if(rawPage!==null){try{const genre=Object.hasOwn(genres,filter)?genres[filter]:'';const result=await fetchTmdbResult(type,genre,genre?'':filter,null,year,Number(rawPage));return NextResponse.json({category,source:'tmdb',page:Number(rawPage),...result})}catch{return NextResponse.json({error:'Featured titles unavailable'}, {status:503})}}
  if(titleSearch){
    try {const result=await fetchTmdbResult(type,'',filter,null,year,1);return NextResponse.json({category,source:'tmdb',items:result.items});}
    catch{return NextResponse.json({error:'Title search temporarily unavailable.'},{status:503})}
  }
  const tmdbItems = await fetchTmdb(type,titleSearch?'':(genres[filter]||''),titleSearch?filter:(genres[filter]?'':filter),homeCycle,year);
  if (tmdbItems.length > 0) {
    return NextResponse.json({ category, source: "tmdb", items: tmdbItems });
  }

  return NextResponse.json({
    category,
    source: "none",
    items: [],
    note: "Add TMDB_API_KEY in Vercel env vars for live TMDB movies & series.",
  });
}
