export interface CategoryConfig {
  slug: string;
  title: string;
  description: string;
  query: string;
  format: "all" | "music" | "video" | "podcast" | "mix" | "playlist";
}

export const CATEGORIES: Record<string, CategoryConfig> = {
  music: {
    slug: "music",
    title: "Music",
    description: "Official tracks, albums, and trending music videos.",
    query: "top music hits official audio 2026",
    format: "music",
  },
  mixes: {
    slug: "mixes",
    title: "DJ Mixes & Radio",
    description: "Nonstop DJ sets, live radio mixes, and chill sessions.",
    query: "dj mix nonstop set 2026",
    format: "mix",
  },
  podcasts: {
    slug: "podcasts",
    title: "Podcasts & Shows",
    description: "Full-length podcast episodes, interviews, and talk shows.",
    query: "podcast full episode interview 2026",
    format: "podcast",
  },
  playlists: {
    slug: "playlists",
    title: "YouTube Playlists",
    description: "Curated YouTube playlists — afrobeats, amapiano, hip-hop, chill, and more.",
    query: "afrobeats playlist hits 2026",
    format: "playlist",
  },
  films: {
    slug: "films",
    title: "Films",
    description: "Browse films. Playback availability depends on the source and region.",
    query: "official movie trailer 2026",
    format: "video",
  },
  series: {
    slug: "series",
    title: "TV Series",
    description: "Trending TV shows, dramas, and series.",
    query: "official tv series full episode 2026",
    format: "video",
  },
  anime: {
    slug: "anime",
    title: "Anime",
    description: "Trending seasonal anime, subbed & dubbed.",
    query: "trending anime 2026",
    format: "video",
  },
  "new-popular": {
    slug: "new-popular",
    title: "New & Popular",
    description: "What's trending right now across music, mixes, and cinema.",
    query: "trending music video 2026",
    format: "all",
  },
};

export function getCategory(slug: string): CategoryConfig | null {
  return CATEGORIES[slug] ?? null;
}
