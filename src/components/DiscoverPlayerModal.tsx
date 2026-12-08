"use client";

import React, { useEffect, useState } from "react";
import type { DiscoverItem } from "@/app/api/discover/route";
import { SaveButton } from "./SaveButton";
import { AnimeYouTubeResults } from "./AnimeYouTubeResults";
import { AnimeFallbackPlayer } from "./AnimeFallbackPlayer";
import { LiveTvPlayer } from "./LiveTvPlayer";

interface DiscoverPlayerModalProps {
  item: DiscoverItem | null;
  onClose: () => void;
  expanded: boolean;
}

export function DiscoverPlayerModal({ item, onClose, expanded }: DiscoverPlayerModalProps) {
  const [mode, setMode] = useState<"video" | "lyrics">("video");
  const [lyrics, setLyrics] = useState<string | null>(null);
  const [loadingLyrics, setLoadingLyrics] = useState(false);
  const [season, setSeason] = useState(1);
  const [episode, setEpisode] = useState(1);
  const [animeSources, setAnimeSources] = useState<{episodes:{title:string;site:string;url:string}[]; links:{site:string;url:string}[]; trailer:string|null; error?:string}|null>(null);
  useEffect(() => {
    if (!item?.id.startsWith("anilist-")) return;
    let cancelled = false;
    fetch(`/api/anime?id=${encodeURIComponent(item.id.slice(8))}`).then(r => r.json()).then(data => { if (!cancelled) setAnimeSources(data); }).catch(() => { if (!cancelled) setAnimeSources({episodes:[], links:[], trailer:null, error:"Could not load sources."}); });
    return () => { cancelled = true; };
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    setMode("video");
    setLyrics(null);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onClose]);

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

  if (!item) return null;

  const isTmdbTv = item.id.startsWith("tmdb-tv-");
  const isAnilist = item.id.startsWith("anilist-");
  const isLiveTv = item.id.startsWith("livetv-");
  const hasLyrics = item.kind === "video" && !item.id.startsWith("tmdb-") && !isAnilist && !isLiveTv && (item.format === "music" || (item.format === "video" && /official (music )?video|music video/i.test(item.title)));
  const tmdbTvId = isTmdbTv ? item.id.replace("tmdb-tv-", "") : "";

  const activeEmbedUrl = isTmdbTv
    ? `https://vidsrc.to/embed/tv/${tmdbTvId}/${season}/${episode}`
    : item.embedUrl;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 md:p-6 backdrop-blur-md"
      style={{ display: expanded ? undefined : "none" }}
      aria-hidden={!expanded}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl overflow-hidden rounded-xl border border-white/15 bg-zinc-950 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-red-600/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {item.format}
              </span>
              <span className="text-xs text-zinc-400">{item.durationLabel}</span>
            </div>
            <h3 className="mt-1 truncate text-base font-bold text-white">
              {item.title}
            </h3>
            <p className="truncate text-xs text-zinc-400">{item.creator}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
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
              onClick={onClose}
              aria-label="Minimize player"
              className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        {mode === "video" ? (
          <>
            {isLiveTv ? <LiveTvPlayer url={item.embedUrl} title={item.title} /> : isAnilist ? (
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
            ) : <div className="aspect-video w-full bg-black">
              <iframe
                src={activeEmbedUrl}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>}

            {isTmdbTv && (
              <div className="border-t border-white/10 bg-zinc-900/80 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  {isTmdbTv && (
                    <label className="flex items-center gap-1.5 text-xs text-zinc-300">
                      <span>Season</span>
                      <select
                        value={season}
                        onChange={(e) => {
                          setSeason(Number(e.target.value));
                          setEpisode(1);
                        }}
                        className="rounded bg-zinc-800 border border-white/15 px-2 py-1 text-xs text-white"
                      >
                        {[1, 2, 3, 4, 5].map((s) => (
                          <option key={s} value={s}>
                            S{s}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}

                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    <span className="text-xs text-zinc-400 mr-1">Episodes:</span>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((ep) => (
                      <button
                        key={ep}
                        type="button"
                        onClick={() => setEpisode(ep)}
                        className={`rounded px-2.5 py-1 text-xs font-semibold transition ${
                          episode === ep
                            ? "bg-[#e50914] text-white"
                            : "bg-white/10 text-zinc-300 hover:bg-white/20"
                        }`}
                      >
                        E{ep}
                      </button>
                    ))}
                  </div>
                </div>


              </div>
            )}
          </>
        ) : (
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
