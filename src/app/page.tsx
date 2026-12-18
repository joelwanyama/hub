"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { DiscoverItem } from "@/app/api/discover/route";
import { HomeCategories } from "@/components/HomeCategories";
import { HorizontalTabs } from "@/components/HorizontalTabs";
import { useHub } from "@/lib/store";
import {readTaste,writeTaste} from "@/lib/taste";
import { historyFor } from "@/lib/history";
import { useGlobalPlayer } from "@/components/GlobalPlayerContext";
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



interface FeedRow {
  title: string;
  href?: string;
  items: DiscoverItem[];
}

export default function HomePage() {
  const { playItem } = useGlobalPlayer();
  const { activeProfile } = useHub();
  const [taste, setTaste] = useState<UserTaste | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [rows, setRows] = useState<FeedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedIncomplete, setFeedIncomplete] = useState(false);
  const [youtubeStatus, setYoutubeStatus] = useState<"disconnected" | "connected" | "unavailable">("disconnected");
  const requestVersion = useRef(0);
  const lastFeedRefresh = useRef(0);
  const musicVariation = useRef(0);

  const loadFeed = useCallback(async (t: UserTaste) => {
    const version = ++requestVersion.current;
    lastFeedRefresh.current=Date.now();
    setLoading(true);
    const now=new Date();const day=Math.floor(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate())/86400000);
    const seed=Array.from(activeProfile.id).reduce((n,c)=>(n*31+c.charCodeAt(0))%997,0);
    const mood=['new releases','live performances','popular songs','acoustic sessions','fresh tracks','music discoveries'][(day+seed+musicVariation.current)%6];
    const recentCreators = historyFor(activeProfile.id).filter(i => !/^(tmdb-|anilist-|sports-|livetv-|stem-|natgeo-|wrestling-|kids-)/.test(i.id)).map(i=>i.creator).filter(c=>c && c.length<70 && !/youtube/i.test(c));
    const primaryQuery = [
      t.customVibe,
      recentCreators[0] || "",
      t.artists.slice(0, 2).join(" "),
      t.genres.slice(0, 2).join(" "),
      mood,
    ]
      .filter(Boolean)
      .join(" ")
      .trim() || "global music hits";

    const secondaryGenre = t.genres[0] || "global music";

    type YouTubeEntry = {id?:string; snippet?:{title?:string; channelTitle?:string; thumbnails?:{medium?:{url?:string}; default?:{url?:string}}}; status?:{privacyStatus?:string}};
    let connected = false;
    let likes: YouTubeEntry[] = [];
    let subscriptions: YouTubeEntry[] = [];
    let playlists: YouTubeEntry[] = [];
    let libraryFailed = false;
    try {
      const response = activeProfile.isKids ? null : await fetch("/api/youtube/library", {cache:"no-store",headers:{"x-hub-profile":activeProfile.id}});
      if (response?.ok) {
        const library = await response.json();
        connected = !!library.connected;
        likes = Array.isArray(library.likes?.items) ? library.likes.items : [];
        subscriptions = Array.isArray(library.subscriptions?.items) ? library.subscriptions.items : [];
        playlists = Array.isArray(library.playlists?.items) ? library.playlists.items : [];
        libraryFailed = !!(library.likes?.error && library.subscriptions?.error && library.playlists?.error);
      } else if (response && response.status !== 401) libraryFailed = true;
    } catch { libraryFailed = true; }
    if (requestVersion.current !== version) return;
    setYoutubeStatus(libraryFailed ? "unavailable" : connected ? "connected" : "disconnected");
    const channelNames = [...subscriptions.map(x => x.snippet?.title), ...likes.map(x => x.snippet?.channelTitle)]
      .filter((name): name is string => typeof name === "string" && !!name.trim())
      .filter((name, i, all) => all.indexOf(name) === i).slice(0, 2);
    const queries = [
      ...channelNames.map(name => ({title:`Inspired by ${name} on YouTube`, href:"/youtube-library", q:`${name} ${t.genres[0] || "music"}`, format:"all"})),
      { title: "Made For You", href: "/browse/new-popular", q: primaryQuery, format: "all" },
      { title: "DJ Mixes & Radio", href: "/browse/mixes", q: `${secondaryGenre} dj mix`, format: "mix" },
      { title: "Music Videos", href: "/browse/music", q: `${primaryQuery} official video`, format: "video" },
      { title: "Podcasts & Shows", href: "/browse/podcasts", q: `${secondaryGenre} podcast`, format: "podcast" },
      { title: "YouTube Playlists", href: "/browse/playlists", q: `${secondaryGenre} playlist`, format: "playlist" },
    ];

    try {
      const seenIds = new Set<string>();
      const likedItems: DiscoverItem[] = likes.filter(x => typeof x.id === "string" && /^[\w-]{11}$/.test(x.id)).map(x => ({id:x.id!, kind:"video", format:"video", title:x.snippet?.title || "YouTube video", creator:x.snippet?.channelTitle || "YouTube", thumbnailUrl:x.snippet?.thumbnails?.medium?.url || `https://i.ytimg.com/vi/${x.id}/hqdefault.jpg`, durationLabel:"Liked video", viewCount:"", embedUrl:`https://www.youtube.com/embed/${x.id}?autoplay=1&rel=0`, watchUrl:`https://www.youtube.com/watch?v=${x.id}`}));
      const publicPlaylists: DiscoverItem[] = playlists.filter(x => x.status?.privacyStatus === "public" && typeof x.id === "string" && /^[\w-]+$/.test(x.id)).map(x => ({id:x.id!, kind:"playlist", format:"playlist", title:x.snippet?.title || "YouTube playlist", creator:x.snippet?.channelTitle || "YouTube", thumbnailUrl:x.snippet?.thumbnails?.medium?.url || x.snippet?.thumbnails?.default?.url || "", durationLabel:"Your playlist", viewCount:"", embedUrl:`https://www.youtube.com/embed/videoseries?list=${x.id}&autoplay=1`, watchUrl:`https://www.youtube.com/playlist?list=${x.id}`}));
      const personalRows: FeedRow[] = [
        {title:"Your liked YouTube videos", href:"/youtube-library", items:likedItems},
        {title:"Your public YouTube playlists", href:"/youtube-library", items:publicPlaylists},
      ].filter(row => row.items.length > 0);
      let failures=0;
      const results = await Promise.all(
        queries.map(async (entry) => {
          try {
            const res = await fetch(`/api/discover?q=${encodeURIComponent(entry.q)}&format=${entry.format}&private=1`);
            if (!res.ok) throw new Error('Discovery unavailable');
            const data = await res.json();
            return { title: entry.title, href: entry.href, items: Array.isArray(data.items) ? (data.items as DiscoverItem[]) : [] };
          } catch {
            failures++;
            return { title: entry.title, href: entry.href, items: [] as DiscoverItem[] };
          }
        })
      );
      const deduped = [...personalRows, ...results].map((row) => ({
        ...row,
        items: row.items.filter((item) => {
          if (seenIds.has(item.id)) return false;
          seenIds.add(item.id);
          return true;
        }),
      }));
      if (requestVersion.current === version) {setRows(deduped.filter((r) => r.items.length > 0));setFeedIncomplete(failures>0);}
    } catch {
      if (requestVersion.current === version) {setRows([]);setFeedIncomplete(true);}
    } finally {
      if (requestVersion.current === version) setLoading(false);
    }
  }, [activeProfile.id]);

  useEffect(() => {
    try {
      const saved = activeProfile.isKids ? null : readTaste(activeProfile.id);
      if (saved) {
        const parsed = saved;
        setTaste(parsed);
        loadFeed(parsed);
        return;
      }
    } catch {
      // ignore
    }
    const defaultTaste: UserTaste = {
      genres: ["Pop"],
      artists: [],
    };
    setTaste(defaultTaste);
    loadFeed(defaultTaste);
  }, [loadFeed]);

  useEffect(()=>{const refresh=()=>{try{const saved=activeProfile.isKids?null:readTaste(activeProfile.id);if(saved){const t=saved;setTaste(t);loadFeed(t)}}catch{}};window.addEventListener("hub:taste-changed",refresh);return()=>window.removeEventListener("hub:taste-changed",refresh)},[loadFeed,activeProfile.id,activeProfile.isKids]);

  useEffect(()=>{const refresh=()=>{if(document.visibilityState==='visible'&&Date.now()-lastFeedRefresh.current>=10*60*1000){musicVariation.current++;const selected=activeProfile.isKids?null:readTaste(activeProfile.id);loadFeed(selected||{genres:['Pop'],artists:[]})}};const timer=window.setInterval(refresh,30*60*1000);window.addEventListener('focus',refresh);document.addEventListener('visibilitychange',refresh);return()=>{clearInterval(timer);window.removeEventListener('focus',refresh);document.removeEventListener('visibilitychange',refresh)}},[loadFeed,activeProfile.id,activeProfile.isKids]);

  useEffect(()=>{const refresh=()=>{musicVariation.current++;const selected=activeProfile.isKids?null:readTaste(activeProfile.id);loadFeed(selected||{genres:['Pop'],artists:[]})};window.addEventListener('hub:refresh-music',refresh);return()=>window.removeEventListener('hub:refresh-music',refresh)},[loadFeed,activeProfile.id,activeProfile.isKids]);

  const handleSaveTaste = (newTaste: UserTaste) => {
    setTaste(newTaste);
    setShowOnboarding(false);
    if (!writeTaste(activeProfile.id,newTaste)) loadFeed(newTaste);
  };

  const heroPool=rows.slice(0,3).flatMap(row=>row.items).filter(i=>!!i.thumbnailUrl);
  const heroDay=Math.floor(Date.UTC(new Date().getFullYear(),new Date().getMonth(),new Date().getDate())/86400000);
  const heroItem = heroPool.length ? heroPool[heroDay % Math.min(heroPool.length,12)] : null;

  return (
    <HomeCategories><div className="pb-12">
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
            {loading ? <><div className="h-10 w-72 animate-pulse rounded bg-zinc-800" /><div className="mt-4 h-5 w-48 animate-pulse rounded bg-zinc-800" /></> : <><h1 className="text-3xl font-bold">Find your sound</h1><p className="mt-3 text-zinc-400">Music picks are unavailable right now. Try again or explore another section.</p><button type="button" onClick={()=>loadFeed(taste||{genres:['Pop'],artists:[]})} className="mt-5 rounded bg-white px-5 py-2 font-bold text-black">Retry music</button></>}
          </div>
        )}
      </section>

      {/* Inline Non-Blocking Taste Chip Bar */}
      <div className="relative z-20 -mt-12 md:-mt-16 mx-auto max-w-[1600px] px-4 md:px-10 mb-6">
        <HorizontalTabs label="Vibe" role="group" className="vibe-tabs">
          <span className="shrink-0 self-center text-xs font-semibold text-zinc-400 mr-1">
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
        </HorizontalTabs>
      </div>

      <div className="mx-auto max-w-[1600px] px-4 md:px-10 mb-4 text-xs text-zinc-400">
        {youtubeStatus === "connected" ? <>Connected to YouTube; available likes and subscriptions personalize this feed. <Link className="underline" href="/youtube-library">Manage connection</Link></> : youtubeStatus === "unavailable" ? <>YouTube library unavailable; showing your selected tastes instead. <Link className="underline" href="/youtube-library">Check connection</Link></> : <>Recommendations use your selected tastes. <Link className="underline" href="/youtube-library">Connect YouTube</Link> to personalize further.</>}
      </div>
      {feedIncomplete&&rows.length>0&&<p role="status" className="mx-auto max-w-[1600px] px-4 md:px-10 mb-4 text-xs text-zinc-400">Some music picks could not load. <button type="button" onClick={()=>loadFeed(taste||{genres:['Pop'],artists:[]})} className="underline">Try again</button></p>}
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
                  <div className="no-scrollbar flex items-stretch gap-3 overflow-x-auto px-4 md:px-10 py-2">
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
                          <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#0b0b0f]/80 text-[10px] font-semibold text-zinc-200">
                            {item.durationLabel}
                          </span>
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
    </div></HomeCategories>
  );
}
