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
}

async function fetchAniListTrending(): Promise<EntertainmentItem[]> {
  const query = `
    query {
      Page(page: 1, perPage: 16) {
        media(type: ANIME, sort: TRENDING_DESC) {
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
    body: JSON.stringify({ query }),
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

async function fetchTmdb(type: "movie" | "tv"): Promise<EntertainmentItem[]> {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) return [];

  const res = await fetch(
    `https://api.themoviedb.org/3/trending/${type}/week?api_key=${apiKey}`,
    { next: { revalidate: 1800 } }
  );
  if (!res.ok) return [];
  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results.slice(0, 16).map((item: Record<string, unknown>) => ({
    id: `tmdb-${type}-${item.id}`,
    kind: type === "movie" ? "film" : "series",
    title: (item.title as string) || (item.name as string) || "Untitled",
    subtitle: type === "movie" ? "Trending Film" : "Trending Series",
    posterUrl: item.poster_path ? `https://image.tmdb.org/t/p/w500${item.poster_path}` : "",
    backdropUrl: item.backdrop_path ? `https://image.tmdb.org/t/p/w780${item.backdrop_path}` : "",
    trailerEmbedUrl:
      type === "movie"
        ? `https://vidsrc.to/embed/movie/${item.id}`
        : `https://vidsrc.to/embed/tv/${item.id}/1/1`,
    year: null,
    score: typeof item.vote_average === "number" ? `${Math.round(item.vote_average * 10)}%` : null,
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "anime";

  if (category === "anime") {
    const items = await fetchAniListTrending();
    return NextResponse.json({ category, source: "anilist", items });
  }

  const type = category === "films" ? "movie" : "tv";
  const tmdbItems = await fetchTmdb(type);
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
