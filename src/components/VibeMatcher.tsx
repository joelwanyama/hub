"use client";

import React, { useCallback, useEffect, useState } from "react";
import type { DiscoverFormat, DiscoverItem } from "@/app/api/discover/route";
import { DiscoverPlayerModal } from "./DiscoverPlayerModal";

const QUICK_VIBES = [
  { label: "Afrobeats", query: "afrobeats hits mix", format: "music" as DiscoverFormat },
  { label: "Lo-Fi & Chill", query: "lofi hip hop chill beats", format: "mix" as DiscoverFormat },
  { label: "Tech Podcasts", query: "technology AI startup podcast", format: "podcast" as DiscoverFormat },
  { label: "DJ Mixes", query: "dj mix nonstop party", format: "mix" as DiscoverFormat },
  { label: "R&B / Soul", query: "90s r&b soul classics", format: "music" as DiscoverFormat },
  { label: "Gospel", query: "gospel worship praise", format: "music" as DiscoverFormat },
  { label: "YouTube Playlists", query: "top music playlist", format: "playlist" as DiscoverFormat },
  { label: "Music Videos", query: "official music video trending", format: "video" as DiscoverFormat },
];

const FORMAT_TABS: { id: DiscoverFormat; label: string }[] = [
  { id: "all", label: "All" },
  { id: "music", label: "Music" },
  { id: "video", label: "Video" },
  { id: "podcast", label: "Podcasts" },
  { id: "mix", label: "Mixes" },
  { id: "playlist", label: "Playlists" },
];

const STORAGE_KEY = "hub_vibe_prefs_v1";

export function VibeMatcher() {
  const [query, setQuery] = useState("afrobeats chill mix");
  const [format, setFormat] = useState<DiscoverFormat>("all");
  const [items, setItems] = useState<DiscoverItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeItem, setActiveItem] = useState<DiscoverItem | null>(null);

  const runSearch = useCallback(async (q: string, fmt: DiscoverFormat) => {
    const cleanQ = q.trim() || "afrobeats chill mix";
    setLoading(true);
    setError(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ query: cleanQ, format: fmt }));
    } catch {
      // ignore storage errors
    }

    try {
      const res = await fetch(
        `/api/discover?q=${encodeURIComponent(cleanQ)}&format=${encodeURIComponent(fmt)}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not load matches.");
        setItems([]);
      } else {
        setItems(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      setError("Network error while matching your vibe.");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let initialQ = "afrobeats chill mix";
    let initialFmt: DiscoverFormat = "all";
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.query === "string" && parsed.query.trim()) initialQ = parsed.query;
        if (typeof parsed.format === "string") initialFmt = parsed.format as DiscoverFormat;
      }
    } catch {
      // ignore
    }
    setQuery(initialQ);
    setFormat(initialFmt);
    runSearch(initialQ, initialFmt);
  }, [runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query, format);
  };

  return (
    <section className="mx-auto max-w-7xl px-4 md:px-12 pt-6 pb-4">
      <div className="rounded-2xl border border-white/10 bg-zinc-950/90 p-5 md:p-7 shadow-2xl">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-red-400">
              Free • No Login Required
            </span>
            <h2 className="mt-2 text-xl md:text-2xl font-bold text-white">
              What are you in the mood for?
            </h2>
            <p className="text-sm text-zinc-400">
              Describe a vibe, artist, or topic—or pick an option below to match Music, Video, Podcasts, Mixes &amp; Playlists.
            </p>
          </div>
        </div>

        {/* Search / Describe Input */}
        <form onSubmit={handleSubmit} className="mt-4 flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. late night afrobeats, tech podcasts, 90s R&B mix..."
            className="flex-1 rounded-lg border border-white/15 bg-zinc-900 px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-red-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-[#e50914] px-6 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {loading ? "Matching..." : "Match My Vibe"}
          </button>
        </form>

        {/* Quick-Pick Vibe Chips */}
        <div className="mt-4 flex flex-wrap gap-2">
          {QUICK_VIBES.map((vibe) => (
            <button
              key={vibe.label}
              type="button"
              onClick={() => {
                setQuery(vibe.query);
                setFormat(vibe.format);
                runSearch(vibe.query, vibe.format);
              }}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-medium text-zinc-200 transition hover:border-white/30 hover:bg-white/15"
            >
              {vibe.label}
            </button>
          ))}
        </div>

        {/* Format Filter Tabs */}
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 border-b border-white/10">
          {FORMAT_TABS.map((tab) => {
            const active = format === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setFormat(tab.id);
                  runSearch(query, tab.id);
                }}
                className={`shrink-0 rounded-t-md px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-b-2 border-[#e50914] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Results Grid */}
        {error && (
          <div className="mt-4 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {loading
            ? Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="animate-pulse rounded-lg border border-white/10 bg-zinc-900/70 p-2"
                >
                  <div className="aspect-video w-full rounded bg-zinc-800" />
                  <div className="mt-2.5 h-3.5 w-4/5 rounded bg-zinc-800" />
                  <div className="mt-1.5 h-3 w-1/2 rounded bg-zinc-800" />
                </div>
              ))
            : items.slice(0, 12).map((item) => (
                <button
                  key={`${item.kind}-${item.id}`}
                  type="button"
                  onClick={() => setActiveItem(item)}
                  className="group text-left rounded-lg border border-white/10 bg-zinc-900/60 p-2 transition hover:border-white/30 hover:bg-zinc-900"
                >
                  <div className="relative aspect-video w-full overflow-hidden rounded bg-black">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.thumbnailUrl}
                      alt={item.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                    <span className="absolute top-1.5 left-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      {item.format}
                    </span>
                    <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                      {item.durationLabel}
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs font-semibold text-white group-hover:text-red-400">
                    {item.title}
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-zinc-400">
                    {item.creator}
                  </p>
                </button>
              ))}
        </div>
      </div>

      <DiscoverPlayerModal item={activeItem} onClose={() => setActiveItem(null)} />
    </section>
  );
}
