"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { EntertainmentItem } from "@/app/api/entertainment/route";
import type { DiscoverFormat, DiscoverItem } from "@/app/api/discover/route";
import { useGlobalPlayer } from "@/components/GlobalPlayerContext";

const SEARCH_FORMATS: { id: DiscoverFormat; label: string }[] = [
  { id: "all", label: "All" },
  { id: "music", label: "Music" },
  { id: "mix", label: "Mixes" },
  { id: "podcast", label: "Podcasts" },
  { id: "video", label: "Video" },
  { id: "playlist", label: "Playlists" },
];

function SearchResultsInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { playItem } = useGlobalPlayer();
  const q = searchParams.get("q")?.trim() || "";
  const format = (searchParams.get("format") || "all") as DiscoverFormat;
  const scope = ["films","series","anime"].includes(searchParams.get("scope") || "") ? searchParams.get("scope")! : "";
  const [featured, setFeatured] = useState<EntertainmentItem[]>([]);
  const [items, setItems] = useState<DiscoverItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!q) {
      setItems([]); setFeatured([]);
      return;
    }
    let cancelled = false;
    setFeatured([]);
    if (scope) fetch(`/api/entertainment?category=${scope}&filter=${encodeURIComponent(q)}`).then(r=>r.json()).then(d=>{if(!cancelled)setFeatured(Array.isArray(d.items)?d.items:[])}).catch(()=>{});
    setLoading(true);
    fetch(`/api/discover?q=${encodeURIComponent(q)}&format=${encodeURIComponent(format)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setItems(Array.isArray(data.items) ? data.items : []);
        }
      })
      .catch(() => {
        if (!cancelled) setItems([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [q, format, scope]);

  const setFormat = (nextFormat: DiscoverFormat) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("format", nextFormat);
    router.push(`/search?${params.toString()}`);
  };

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <h1 className="text-xl md:text-2xl font-bold text-white mb-4">
        {q ? `Results for "${q}"` : "Search Music, Podcasts, Mixes & Videos"}
      </h1>

      <div className="mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/10 pb-2">
        {SEARCH_FORMATS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFormat(tab.id)}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              format === tab.id
                ? "bg-white text-black"
                : "bg-white/5 text-zinc-300 hover:bg-white/15"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {scope && featured.length>0 && <section className="mb-8"><h2 className="mb-3 text-lg font-bold">{scope === 'films' ? 'Films' : scope === 'series' ? 'Series' : 'Anime'}</h2><div className="flex gap-3 overflow-x-auto pb-3">{featured.filter(x=>x.trailerEmbedUrl).map(x=><button key={x.id} onClick={()=>playItem({id:x.id,kind:'video',format:'video',title:x.title,creator:x.subtitle,thumbnailUrl:x.backdropUrl||x.posterUrl,durationLabel:x.score||'',viewCount:'',embedUrl:x.trailerEmbedUrl!,watchUrl:x.trailerEmbedUrl!})} className="w-36 shrink-0 text-left rounded-lg overflow-hidden bg-zinc-900">{x.posterUrl && <img src={x.posterUrl} alt="" className="aspect-[2/3] w-full object-cover"/>}<span className="block p-2 text-sm font-semibold">{x.title}</span></button>)}</div></section>}
      {scope && <h2 className="mb-3 text-lg font-bold">More videos</h2>}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-video animate-pulse rounded-md bg-zinc-900" />
          ))}
        </div>
      ) : items.length === 0 && q ? (
        <p className="text-sm text-zinc-400">
          No matches found for &ldquo;{q}&rdquo;. Try another artist, song, or vibe.
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div
              key={`${item.kind}-${item.id}`}
              role="button"
              tabIndex={0}
              onClick={() => playItem(item, items)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  playItem(item, items);
                }
              }}
              aria-label={`Play ${item.title}`}
              className="group relative text-left rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] transition hover:border-[#686c82] cursor-pointer"
            >
              <div className="relative aspect-video w-full bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.thumbnailUrl}
                  alt={item.title}
                  loading="lazy"
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
                <span className="absolute top-2 left-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                  {item.format}
                </span>
                <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                  {item.durationLabel}
                </span>
              </div>
              <div className="p-2.5">
                <p className="line-clamp-2 text-xs font-bold text-white">{item.title}</p>
                <p className="truncate text-[11px] text-zinc-400 mt-0.5">{item.creator}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0b0b0f] pt-24 px-4 md:px-10 text-zinc-400 text-sm">
          Loading search...
        </div>
      }
    >
      <SearchResultsInner />
    </Suspense>
  );
}
