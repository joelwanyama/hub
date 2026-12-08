"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { DiscoverItem } from "@/app/api/discover/route";
import { BannerAdSlot } from "@/components/BannerAdSlot";
import { useGlobalPlayer } from "@/components/GlobalPlayerContext";
import { SaveButton } from "@/components/SaveButton";
import { SpotifyTasteModal, type UserTaste } from "@/components/SpotifyTasteModal";

const INLINE_GENRES = [
  "Afrobeats",
  "Amapiano",
  "Hip-Hop",
  "R&B / Soul",
  "Lo-Fi & Chill",
  "DJ Mixes",
  "Podcasts",
  "Gospel",
];

const TASTE_STORAGE_KEY = "hub_taste_v1";

interface FeedRow {
  title: string;
  href?: string;
  items: DiscoverItem[];
}

export default function HomePage() {
  const { playItem } = useGlobalPlayer();
  const [taste, setTaste] = useState<UserTaste | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [rows, setRows] = useState<FeedRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadFeed = useCallback(async (t: UserTaste) => {
    setLoading(true);
    const primaryQuery = [
      t.customVibe,
      t.artists.slice(0, 2).join(" "),
      t.genres.slice(0, 2).join(" "),
    ]
      .filter(Boolean)
      .join(" ")
      .trim() || "afrobeats hits";

    const secondaryGenre = t.genres[0] || "afrobeats";

    const queries = [
      { title: "Made For You", href: "/browse/new-popular", q: primaryQuery, format: "all" },
      { title: "DJ Mixes & Radio", href: "/browse/mixes", q: `${secondaryGenre} dj mix`, format: "mix" },
      { title: "Music Videos", href: "/browse/music", q: `${primaryQuery} official video`, format: "video" },
      { title: "Podcasts & Shows", href: "/browse/podcasts", q: `${secondaryGenre} podcast`, format: "podcast" },
      { title: "YouTube Playlists", href: "/browse/playlists", q: `${secondaryGenre} playlist`, format: "playlist" },
    ];

    try {
      const seenIds = new Set<string>();
      const results = await Promise.all(
        queries.map(async (entry) => {
          const res = await fetch(
            `/api/discover?q=${encodeURIComponent(entry.q)}&format=${entry.format}`
          );
          const data = await res.json();
          const rawItems = Array.isArray(data.items) ? (data.items as DiscoverItem[]) : [];
          return {
            title: entry.title,
            href: entry.href,
            items: rawItems,
          };
        })
      );
      const deduped = results.map((row) => ({
        ...row,
        items: row.items.filter((item) => {
          if (seenIds.has(item.id)) return false;
          seenIds.add(item.id);
          return true;
        }),
      }));
      setRows(deduped.filter((r) => r.items.length > 0));
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(TASTE_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as UserTaste;
        setTaste(parsed);
        loadFeed(parsed);
        return;
      }
    } catch {
      // ignore
    }
    const defaultTaste: UserTaste = {
      genres: ["Afrobeats", "DJ Mixes"],
      artists: ["Burna Boy", "Tems"],
    };
    setTaste(defaultTaste);
    loadFeed(defaultTaste);
  }, [loadFeed]);

  const handleSaveTaste = (newTaste: UserTaste) => {
    setTaste(newTaste);
    setShowOnboarding(false);
    try {
      localStorage.setItem(TASTE_STORAGE_KEY, JSON.stringify(newTaste));
    } catch {
      // ignore
    }
    loadFeed(newTaste);
  };

  const heroItem = rows[0]?.items[0] ?? null;

  return (
    <div className="pb-12">
      {/* Full-bleed Cinema Hero Billboard */}
      <section className="relative w-full overflow-hidden select-none min-h-[72dvh] md:min-h-[80dvh] flex items-end bg-[#0b0b0f]">
        {heroItem ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={heroItem.thumbnailUrl}
              alt={heroItem.title}
              className="absolute inset-0 w-full h-full object-cover object-center opacity-90"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#0b0b0f]/95 via-[#0b0b0f]/60 to-transparent"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/30 to-[#0b0b0f]/40"
            />
            <div className="relative z-10 w-full mx-auto max-w-[1600px] px-4 md:px-10 pb-20 md:pb-24 pt-28 flex items-end justify-between gap-6">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 mb-3">
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#c81824] text-white text-[11px] font-black">
                    H
                  </span>
                  <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#a6a9b8]">
                    {heroItem.format} · {heroItem.durationLabel}
                  </span>
                </div>
                <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-[#f4f4f7] leading-[1.08] line-clamp-2">
                  {heroItem.title}
                </h1>
                <p className="mt-2.5 text-sm sm:text-base text-[#a6a9b8]">
                  {heroItem.creator} {heroItem.viewCount ? `· ${heroItem.viewCount} views` : ""}
                </p>
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => playItem(heroItem, rows[0]?.items)}
                    className="hub-press inline-flex items-center gap-2.5 px-6 py-2.5 rounded-md bg-[#f4f4f7] hover:bg-white text-[#0b0b0f] text-sm sm:text-base font-bold shadow-lg"
                  >
                    ▶ Play Now
                  </button>
                  <SaveButton
                    item={heroItem}
                    variant="pill"
                    className="px-5 py-2.5 text-sm sm:text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOnboarding(true)}
                    className="hub-press inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#272933]/85 hover:bg-[#272933] text-[#f4f4f7] text-sm sm:text-base font-semibold backdrop-blur-sm border border-[#2a2b36]"
                  >
                    Tune Your Taste
                  </button>
                </div>
              </div>
            </div>
          </>
        ) : (
          <div className="relative z-10 w-full mx-auto max-w-[1600px] px-4 md:px-10 pb-20 pt-28">
            <div className="h-10 w-72 animate-pulse rounded bg-zinc-800" />
            <div className="mt-4 h-5 w-48 animate-pulse rounded bg-zinc-800" />
          </div>
        )}
      </section>

      {/* Inline Non-Blocking Taste Chip Bar */}
      <div className="relative z-20 -mt-12 md:-mt-16 mx-auto max-w-[1600px] px-4 md:px-10 mb-6">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <span className="shrink-0 text-xs font-semibold text-zinc-400 mr-1">
            Vibe:
          </span>
          {INLINE_GENRES.map((g) => {
            const active = taste?.genres.includes(g);
            return (
              <button
                key={g}
                type="button"
                onClick={() =>
                  handleSaveTaste({
                    genres: [g],
                    artists: taste?.artists ?? [],
                    customVibe: taste?.customVibe,
                  })
                }
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-white text-black"
                    : "border border-white/15 bg-[#14141a]/90 text-zinc-200 hover:border-white/40"
                }`}
              >
                {g}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setShowOnboarding(true)}
            className="shrink-0 rounded-full border border-red-500/40 bg-red-500/10 px-3.5 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/20"
          >
            + Customize
          </button>
        </div>
      </div>

      {/* Carousel Stack */}
      <div className="relative z-20 space-y-8 md:space-y-10">
        {loading && rows.length === 0 ? (
          <div className="mx-auto max-w-[1600px] px-4 md:px-10 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-video animate-pulse rounded-md bg-zinc-900" />
            ))}
          </div>
        ) : (
          rows.map((row, idx) => (
            <React.Fragment key={row.title}>
              <section className="relative py-1">
                <div className="mx-auto max-w-[1600px] px-4 md:px-10 mb-2.5 flex items-center justify-between">
                  <h2 className="text-base sm:text-lg lg:text-xl font-bold tracking-tight text-[#f4f4f7]">
                    {row.title}
                  </h2>
                  {row.href && (
                    <Link
                      href={row.href}
                      className="text-xs font-semibold text-zinc-400 hover:text-white transition"
                    >
                      See all →
                    </Link>
                  )}
                </div>
                <div className="mx-auto max-w-[1600px]">
                  <div className="no-scrollbar flex items-stretch gap-3 overflow-x-auto px-4 md:px-10 py-2 scroll-smooth">
                    {row.items.slice(0, 12).map((item) => (
                      <div
                        key={`${row.title}-${item.id}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => playItem(item, row.items)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            playItem(item, row.items);
                          }
                        }}
                        aria-label={`Play ${item.title}`}
                        className="group relative shrink-0 w-[230px] sm:w-[260px] lg:w-[285px] text-left select-none cursor-pointer"
                      >
                        <div className="relative aspect-video w-full rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition duration-200 group-hover:border-[#686c82] group-hover:scale-[1.03]">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.thumbnailUrl}
                            alt={item.title}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f]/90 via-transparent to-[#0b0b0f]/20" />
                          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-[#0b0b0f]/80 border border-[#2a2b36] text-[10px] font-bold uppercase tracking-wider text-[#f4f4f7]">
                            {item.format}
                          </span>
                          <span className="absolute top-2 right-12 px-1.5 py-0.5 rounded bg-[#0b0b0f]/80 text-[10px] font-semibold text-zinc-200">
                            {item.durationLabel}
                          </span>
                          <SaveButton
                            item={item}
                            variant="icon"
                            className="absolute top-1.5 right-1.5 z-10"
                          />
                          <div className="absolute inset-x-0 bottom-0 p-2.5">
                            <p className="text-sm font-bold text-[#f4f4f7] truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#a6a9b8] truncate mt-0.5">
                              {item.creator}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {idx === 0 && (
                <BannerAdSlot slotId="hub-home-leaderboard" variant="leaderboard" />
              )}
            </React.Fragment>
          ))
        )}
      </div>

      <SpotifyTasteModal
        open={showOnboarding}
        initialTaste={taste}
        onSave={handleSaveTaste}
        onClose={() => setShowOnboarding(false)}
      />
    </div>
  );
}
