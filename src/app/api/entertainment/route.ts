import { NextRequest, NextResponse } from "next/server";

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
      posterUrl: cover?.extraLarge || cover?.large || "",
      backdropUrl: (m.bannerImage as string) || cover?.extraLarge || "",
      trailerEmbedUrl:
        `https://vidsrc.cc/v2/embed/anime/ani${m.id}/1/sub`,
      year: (m.seasonYear as number) ?? null,
      score: m.averageScore ? `${m.averageScore}%` : null,
    };
  });
}

async function fetchTmdb(type: "movie" | "tv", genre:string, search:string, homeCycle:number|null=null): Promise<EntertainmentItem[]> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return [];

  const params=new URLSearchParams({api_key:apiKey});
  let endpoint=`trending/${type}/week`;
  if(homeCycle!==null&&!genre&&!search){
    // Mix separate real catalog views and pages; these are not claims that every title is new.
    const views=[{endpoint:`trending/${type}/day`,page:1},{endpoint:`trending/${type}/day`,page:2},{endpoint:`discover/${type}`,page:1},{endpoint:`discover/${type}`,page:2},{endpoint:`trending/${type}/week`,page:2},{endpoint:`discover/${type}`,page:3}];
    const view=views[homeCycle];endpoint=view.endpoint;params.set('page',String(view.page));if(endpoint.startsWith('discover/')){params.set('sort_by','popularity.desc');params.set('include_adult','false')}
  }
  if(search){endpoint=`search/${type}`;params.set('query',search);}
  else if(genre){endpoint=`discover/${type}`;params.set('with_genres',genre);params.set('sort_by','popularity.desc');}
  const res = await fetch(`https://api.themoviedb.org/3/${endpoint}?${params}`, { next: { revalidate: 1800 } });
  if (!res.ok) return [];
  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results.slice(0, 24).map((item: Record<string, unknown>) => ({
    id: `tmdb-${type}-${item.id}`,
    kind: type === "movie" ? "film" : "series",
    title: (item.title as string) || (item.name as string) || "Untitled",
    subtitle: type === "movie" ? "Trending Film" : "Trending Series",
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
}

// Metadata fallback only: TMDB's Japanese TV animation is not a complete anime catalogue.
async function fetchTmdbAnime(filter: string, page=1): Promise<EntertainmentItem[]> {
  const key=process.env.TMDB_API_KEY;
  if (!key) return [];
  const genres: Record<string,string> = {Action:'10759', Fantasy:'10765', 'Sci-Fi':'10765'};
  const isGenre=['Action','Fantasy','Romance','Sci-Fi','Slice of Life'].includes(filter);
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
    id:`tmdb-anime-${item.id}`,kind:'anime',title:(item.name as string)||'Anime',subtitle:'Japanese animation · TV',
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
  const animeGenres:Record<string,string>={'Action':'Action','Fantasy':'Fantasy','Romance':'Romance','Sci-Fi':'Sci-Fi','Slice of Life':'Slice of Life'};
  if (category === "anime") {
    let items:EntertainmentItem[]=[];
    try { items = await fetchAniListTrending(animeGenres[filter]||'',animeGenres[filter]?'':filter, homeCycle===null?1:(homeCycle%3)+1); } catch { /* Try the separate metadata fallback below. */ }
    if(items.length) return NextResponse.json({ category, source: "anilist", items });
    try {
      const fallback=await fetchTmdbAnime(filter,homeCycle===null?1:(homeCycle%3)+1);
      return NextResponse.json({ category, source: fallback.length?'tmdb-anime-fallback':'none', items:fallback, note:'AniList is unavailable or returned no results. Showing available Japanese TV animation from TMDB where possible.' });
    } catch { return NextResponse.json({category,source:'none',items:[],note:'Anime metadata is temporarily unavailable.'}); }
  }

  const type = category === "films" ? "movie" : "tv";
  const filmGenres:Record<string,string>={'Action':'28','Sci-Fi':'878','Thriller':'53','Comedy':'35','Animation':'16'};
  const tvGenres:Record<string,string>={'Crime & Mystery':'80','Drama':'18','Sci-Fi':'10765','Comedy':'35','Docuseries':'99'};
  const genres=type==='movie'?filmGenres:tvGenres;
  const tmdbItems = await fetchTmdb(type,genres[filter]||'',genres[filter]?'':filter,homeCycle);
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
