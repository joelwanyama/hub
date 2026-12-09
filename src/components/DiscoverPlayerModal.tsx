"use client";

import React, { useEffect, useRef, useState } from "react";
import type { DiscoverItem } from "@/app/api/discover/route";
import { SeriesEpisodes } from "./SeriesEpisodes";
import { SaveButton } from "./SaveButton";
import { AnimeYouTubeResults } from "./AnimeYouTubeResults";
import { AnimeFallbackPlayer } from "./AnimeFallbackPlayer";
import { LiveTvPlayer } from "./LiveTvPlayer";
import { useHub } from "@/lib/store";
import { OpenFilmPlayer } from "./OpenFilmPlayer";

interface DiscoverPlayerModalProps {
  item: DiscoverItem | null;
  onClose: () => void;
  onMinimize: () => void;
  expanded: boolean;
}

export function DiscoverPlayerModal({ item, onClose, onMinimize, expanded }: DiscoverPlayerModalProps) {
  const { activeProfile } = useHub();
  const frameRef = useRef<HTMLDivElement>(null);
  const [fullScreenError, setFullScreenError] = useState("");
  const [mode, setMode] = useState<"video" | "lyrics">("video");
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [playerAttempt, setPlayerAttempt] = useState(0);
  const [animeSources, setAnimeSources] = useState<{episodes:{title:string;site:string;url:string}[]; links:{site:string;url:string}[]; trailer:string|null; error?:string}|null>(null);
  useEffect(() => {
    setAnimeSources(null);
    if (!item?.id.startsWith("anilist-")) return;
    let cancelled = false;
    fetch(`/api/anime?id=${encodeURIComponent(item.id.slice(8))}`).then(r => r.json()).then(data => { if (!cancelled) setAnimeSources(data); }).catch(() => { if (!cancelled) setAnimeSources({episodes:[], links:[], trailer:null, error:"Could not load sources."}); });
    return () => { cancelled = true; };
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    setMode("video");
    setLyrics(null);

    let savedSeason = 1, savedEpisode = 1;
    if (item.id.startsWith("tmdb-tv-") || item.id.startsWith("tmdb-anime-")) {
      try {
        const saved = JSON.parse(localStorage.getItem(`hub_episode_v1_${activeProfile.id}_${item.id}`) || "null");
        if (Number.isInteger(saved?.season) && saved.season >= 1 && saved.season <= 999 && Number.isInteger(saved?.episode) && saved.episode >= 1 && saved.episode <= 10000) { savedSeason = saved.season; savedEpisode = saved.episode; }
      } catch { /* Storage can be unavailable or corrupted. */ }
    }
    setSeason(savedSeason); setEpisode(savedEpisode); setPlayerAttempt(0);
  }, [item?.id, activeProfile.id]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && expanded) onMinimize();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onMinimize, expanded]);

  useEffect(() => {
    if (!item || mode !== "lyrics" || lyrics !== null) return;
    let cancelled = false;
    setLoadingLyrics(true);
    fetch(
      `/api/lyrics?title=${encodeURIComponent(item.title)}&artist=${encodeURIComponent(
        item.creator
      )}`
    )
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        const text =
          data.plainLyrics ||
          (typeof data.syncedLyrics === "string"
            ? data.syncedLyrics.replace(/\[\d{2}:\d{2}\.\d{2,3}\]/g, "").trim()
            : null) ||
          "No synced lyrics found for this track/mix.";
        setLyrics(text);
      })
      .catch(() => {
        if (!cancelled) setLyrics("Lyrics unavailable right now.");
      })
      .finally(() => {
        if (!cancelled) setLoadingLyrics(false);
      });
    return () => {
      cancelled = true;
    };
  }, [item, mode, lyrics]);

  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [expanded]);

  if (!item) return null;

  const isTmdbAnime = item.id.startsWith("tmdb-anime-");
  const isTmdbTv = item.id.startsWith("tmdb-tv-") || isTmdbAnime;
  const isAnilist = item.id.startsWith("anilist-");
  const isLiveTv = item.id.startsWith("livetv-");
  const isOpenFilm = item.id === "open-film-big-buck-bunny";
  const hasLyrics = item.kind === "video" && !item.id.startsWith("tmdb-") && !isAnilist && !isLiveTv && (item.format === "music" || (item.format === "video" && /official (music )?video|music video/i.test(item.title)));
  const tmdbTvId = isTmdbTv ? item.id.replace(/^tmdb-(?:tv|anime)-/, "") : "";

  const isCinema = isOpenFilm || isTmdbTv || item.id.startsWith("tmdb-movie-") || isAnilist;
  const isYouTube = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i.test(item.embedUrl);
  let youtubeLink = "";
  try { const u = new URL(item.watchUrl); if (["youtube.com","www.youtube.com","youtu.be"].includes(u.hostname) && u.protocol === "https:") youtubeLink = u.href; } catch {}
  const rememberEpisode = (nextSeason:number, nextEpisode:number) => {
    try { localStorage.setItem(`hub_episode_v1_${activeProfile.id}_${item.id}`, JSON.stringify({season:nextSeason, episode:nextEpisode})); } catch { /* Playback still works without storage. */ }
    setSeason(nextSeason); setEpisode(nextEpisode);
  };
  const enterFullScreen = async () => {
    try {
      if (!frameRef.current?.requestFullscreen) throw new Error('unsupported');
      await frameRef.current.requestFullscreen();
      const orientation = screen.orientation as ScreenOrientation & {lock?: (mode:string)=>Promise<void>};
      if (orientation?.lock) orientation.lock('landscape').catch(()=>{});
      setFullScreenError('');
    } catch { setFullScreenError('Full screen is unavailable here. Try the player’s own full-screen control.'); }
  };
  const activeEmbedUrl = isTmdbTv
    ? `https://vidsrc.to/embed/tv/${tmdbTvId}/${season}/${episode}`
    : item.embedUrl;

  return (
    <div
      role="dialog" aria-modal="true" aria-label={`Player: ${item.title}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 md:p-6"
      style={{ display: expanded ? undefined : "none" }}
      aria-hidden={!expanded}
      onClick={onClose}
    >
      <div
        className="relative h-[100dvh] md:h-auto md:max-h-[94dvh] w-full max-w-6xl overflow-y-auto bg-zinc-950 md:rounded-xl md:border md:border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`relative overflow-hidden border-b border-white/10 ${isCinema ? "bg-zinc-950" : isLiveTv ? "bg-zinc-900" : "bg-[#111019]"}`}>
          {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${isCinema ? "object-center opacity-65" : "opacity-35"}`} />}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/30" /><div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-black/10 to-black/30" />
          <div className={`relative flex items-end justify-between gap-3 px-4 py-5 md:px-7 md:py-7 ${isCinema ? "min-h-44 md:min-h-60" : "min-h-28 md:min-h-36"}`}>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-red-600/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {isLiveTv ? "LIVE TV" : (isAnilist || isTmdbAnime) ? "ANIME" : isTmdbTv ? "SERIES" : (isOpenFilm || item.id.startsWith("tmdb-movie-")) ? "FILM" : item.kind === "playlist" ? "PLAYLIST" : hasLyrics ? "MUSIC" : "VIDEO"}
              </span>
              <span className="text-xs text-zinc-400">{item.durationLabel}</span>
            </div>
            <h3 className={`mt-2 line-clamp-2 font-extrabold tracking-tight text-white drop-shadow-lg ${isCinema ? "text-3xl md:text-5xl" : "text-xl md:text-3xl"}`}>
              {item.title}
            </h3>
            <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-zinc-200 md:text-sm">{item.creator}</p>{isTmdbTv && <p className="mt-2 text-xs font-semibold text-white/80">Season {season} · Episode {episode}</p>}
          </div>

          <div className="flex max-w-[42%] shrink-0 flex-wrap items-center justify-end gap-2">
            <SaveButton item={item} variant="pill" />
            {hasLyrics && <button
              type="button"
              onClick={() => setMode(mode === "video" ? "lyrics" : "video")}
              className="rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
            >
              {mode === "video" ? "Lyrics & Info" : "Back to Player"}
            </button>}
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Minimize player"
              className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              −
            </button>
            <button type="button" onClick={onClose} aria-label="Close player" className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20">✕</button>
          </div>
          </div>
        </div>

        {/* Body */}
        <div style={{display:mode === "video" ? undefined : "none"}}>
          <>
            {(isLiveTv || isYouTube || isTmdbTv || item.id.startsWith("tmdb-movie-")) && <p className="border-b border-white/10 bg-zinc-900/90 px-4 py-2 text-xs text-zinc-300" role="note">{isLiveTv ? "Live channels control their broadcasts and may include ads." : isYouTube ? "YouTube controls playback and may show ads; Hub cannot remove them." : "Third-party playback may include ads or redirects. Hub does not control them."}</p>}
            {isOpenFilm ? <OpenFilmPlayer url={item.embedUrl} title={item.title} artwork={item.thumbnailUrl}/> : isLiveTv ? <LiveTvPlayer url={item.embedUrl} title={item.title} /> : isAnilist ? (
              <div className="max-h-[65vh] overflow-y-auto p-5">
                <AnimeFallbackPlayer title={item.title} />
                <AnimeYouTubeResults title={item.title} />
                <p className="text-sm text-zinc-300">Watch episodes with the listed providers. Availability, subtitles and subscription requirements vary by region.</p>
                {!animeSources ? <p className="mt-4 text-sm text-zinc-400">Loading sources…</p> : <>
                  {animeSources.error && <p className="mt-4 text-sm text-amber-400">{animeSources.error}</p>}
                  {!!animeSources.links?.length && <div className="mt-4 flex flex-wrap gap-2">{animeSources.links.map((link, i) => <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" className="rounded bg-red-700 px-3 py-2 text-sm">Watch on {link.site} ↗</a>)}</div>}
                  {!!animeSources.episodes?.length && <div className="mt-5"><h4 className="font-bold">Available episode links</h4><div className="mt-2 grid gap-2">{animeSources.episodes.map((ep,i) => <a key={i} href={ep.url} target="_blank" rel="noopener noreferrer" className="rounded bg-zinc-900 px-3 py-2 text-sm hover:bg-zinc-800">{ep.title} · {ep.site} ↗</a>)}</div></div>}
                  {!animeSources.links?.length && !animeSources.episodes?.length && <p className="mt-4 text-sm text-zinc-400">No episode provider links were supplied by AniList for this title.</p>}
                  {animeSources.trailer && <a href={animeSources.trailer} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm underline">Watch trailer on YouTube ↗</a>}
                </>}
              </div>
            ) : <div ref={frameRef} className="aspect-video w-full bg-black">
              {(!isYouTube || expanded) && <iframe
                key={`${item.id}-${season}-${episode}-${playerAttempt}`}
                src={activeEmbedUrl}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />}
            </div>}

            {isTmdbTv && <SeriesEpisodes id={tmdbTvId} season={season} episode={episode} onSeason={n=>rememberEpisode(n,1)} onEpisode={n=>rememberEpisode(season,n)}/>}
            {!isAnilist && !isLiveTv && !isOpenFilm && <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-zinc-400"><button type="button" onClick={enterFullScreen} className="rounded bg-zinc-800 px-3 py-2 font-semibold text-white hover:bg-zinc-700">Full screen</button>{fullScreenError && <span role="status">{fullScreenError}</span>}{!isYouTube && <button type="button" onClick={()=>setPlayerAttempt(n=>n+1)} className="rounded bg-zinc-800 px-3 py-2 font-semibold text-white hover:bg-zinc-700">Reload player</button>}{isYouTube && youtubeLink && <a href={youtubeLink} target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">Not playing? Open on YouTube ↗</a>}</div>}
          </>
        </div>
        {mode === "lyrics" && (
          <div className="grid gap-6 p-6 md:grid-cols-[220px_1fr] max-h-[70vh] overflow-y-auto">
            <div className="space-y-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.thumbnailUrl}
                alt={item.title}
                className="aspect-video w-full rounded-lg object-cover border border-white/10"
              />
              <a
                href={item.watchUrl}
                target="_blank"
                rel="noreferrer"
                className="block w-full rounded-md bg-white/10 py-2 text-center text-xs font-semibold text-white transition hover:bg-white/20"
              >
                Open on YouTube ↗
              </a>
            </div>
            <div className="whitespace-pre-line text-sm leading-relaxed text-zinc-200">
              {loadingLyrics ? "Fetching lyrics..." : lyrics}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
