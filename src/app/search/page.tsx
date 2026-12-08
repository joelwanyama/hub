"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { DiscoverItem } from "@/app/api/discover/route";
import { DiscoverPlayerModal } from "@/components/DiscoverPlayerModal";

function SearchResultsInner() {
  const searchParams = useSearchParams();
  const q = searchParams.get("q")?.trim() || "";
  const [items, setItems] = useState<DiscoverItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeItem, setActiveItem] = useState<DiscoverItem | null>(null);

  useEffect(() => {
    if (!q) {
      setItems([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(`/api/discover?q=${encodeURIComponent(q)}&format=all`)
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
  }, [q]);

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <h1 className="text-xl md:text-2xl font-bold text-white mb-6">
        {q ? `Results for "${q}"` : "Search Music, Podcasts, Mixes & Videos"}
      </h1>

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
            <button
              key={`${item.kind}-${item.id}`}
              type="button"
              onClick={() => setActiveItem(item)}
              className="group text-left rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] transition hover:border-[#686c82]"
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
            </button>
          ))}
        </div>
      )}

      <DiscoverPlayerModal item={activeItem} onClose={() => setActiveItem(null)} />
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
