export type TitleKind = "film" | "series";
export type MaturityRating = "G" | "PG" | "PG-13" | "TV-PG" | "TV-14" | "TV-MA" | "R";
export type RatingSentiment = "up" | "double_up" | "down" | null;

export interface SubtitleTrack {
  lang: "en" | "es";
  label: string;
  src: string;
}

export interface ChapterMarker {
  label: string;
  startSec: number;
}

export interface Episode {
  id: string;
  titleId: string;
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  synopsis: string;
  durationSec: number;
  runtimeLabel: string;
  thumbnailUrl: string;
  videoUrl: string;
  streamKey: string;
  subtitles: SubtitleTrack[];
  introStartSec: number;
  introEndSec: number;
  creditsStartSec: number;
  chapters: ChapterMarker[];
}

export interface CatalogTitle {
  id: string;
  slug: string;
  kind: TitleKind;
  title: string;
  tagline: string;
  synopsis: string;
  releaseYear: number;
  maturityRating: MaturityRating;
  isKidsSafe: boolean;
  durationSec: number;
  runtimeLabel: string;
  qualityBadge: "4K" | "HD";
  audioBadge: "Spatial" | "5.1";
  matchScore: number;
  genres: string[];
  moodTags: string[];
  cast: string[];
  creators: string[];
  backdropUrl: string;
  posterUrl: string;
  videoUrl: string;
  streamKey: string;
  subtitles: SubtitleTrack[];
  introStartSec: number;
  introEndSec: number;
  creditsStartSec: number;
  chapters: ChapterMarker[];
  top10Rank?: number;
  isFeaturedHero?: boolean;
  isNewRelease?: boolean;
  episodes?: Episode[];
}

export interface ViewerProfile {
  id: string;
  name: string;
  avatarColor: string;
  avatarBg: string;
  avatarSymbol: string;
  isKids: boolean;
  autoplayNext: boolean;
  autoplayPreviews: boolean;
}

export interface WatchProgressEntry {
  titleId: string;
  episodeId?: string;
  positionSec: number;
  durationSec: number;
  updatedAt: number;
}

export interface ProfileState {
  continueWatching: Record<string, WatchProgressEntry>;
  myList: string[];
  ratings: Record<string, RatingSentiment>;
}

export interface HubPersistedState {
  activeProfileId: string;
  profiles: ViewerProfile[];
  perProfile: Record<string, ProfileState>;
}
