"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import type { DiscoverItem } from "@/app/api/discover/route";
import type { EntertainmentItem } from "@/app/api/entertainment/route";
import { DiscoverPlayerModal } from "@/components/DiscoverPlayerModal";
import { BannerAdSlot } from "@/components/BannerAdSlot";

const CATEGORY_TITLES: Record<string, string> = {
  music: "Music & Playlists",
  podcasts: "Podcasts & DJ Mixes",
  series: "Series & Anime",
  films: "Films & Trailers",
  "new-popular": "New & Popular",
};

export default function BrowseCategoryPage() {
  const params = useParams<{ category: string }>();
  const category = params?.category || "music";
  const pageTitle = CATEGORY_TITLES[category] || "Browse";

  const [discoverItems, setDiscoverItems] = useState<DiscoverItem[]>([]);
  const [entertainmentItems, setEntertainmentItems] = useState<EntertainmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeItem, setActiveItem] = useState<DiscoverItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    async function load() {
      try {
        if (category === "music") {
          const res = await fetch("/api/discover?q=top+music+hits+2026&format=music");
          const data = await res.json();
          if (!cancelled) setDiscoverItems(Array.isArray(data.items) ? data.items : []);
        } else if (category === "podcasts") {
          const res = await fetch("/api/discover?q=trending+podcast+dj+mix&format=podcast");
          const data = await res.json();
          if (!cancelled) setDiscoverItems(Array.isArray(data.items) ? data.items : []);
        } else if (category === "series" || category === "new-popular") {
          const [animeRes, tvRes, ytRes] = await Promise.all([
            fetch("/api/entertainment?category=anime").then((r) => r.json()),
            fetch("/api/entertainment?category=series").then((r) => r.json()),
            fetch("/api/discover?q=official+series+trailer+2026&format=video").then((r) => r.json()),
          ]);
          if (!cancelled) {
            const combined = [
              ...(Array.isArray(tvRes.items) ? tvRes.items : []),
              ...(Array.isArray(animeRes.items) ? animeRes.items : []),
            ];
            setEntertainmentItems(combined);
            setDiscoverItems(Array.isArray(ytRes.items) ? ytRes.items : []);
          }
        } else if (category === "films") {
          const [filmRes, ytRes] = await Promise.all([
            fetch("/api/entertainment?category=films").then((r) => r.json()),
            fetch("/api/discover?q=official+movie+trailer+2026&format=video").then((r) => r.json()),
          ]);
          if (!cancelled) {
            setEntertainmentItems(Array.isArray(filmRes.items) ? filmRes.items : []);
            setDiscoverItems(Array.isArray(ytRes.items) ? ytRes.items : []);
          }
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [category]);

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl md:text-3xl font-extrabold text-white">{pageTitle}</h1>
      </div>

      <BannerAdSlot slotId={`hub-browse-${category}`} variant="leaderboard" />

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mt-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-video animate-pulse rounded-md bg-zinc-900" />
          ))}
        </div>
      ) : (
        <div className="space-y-10 mt-6">
          {entertainmentItems.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-white mb-3">
                Trending {category === "films" ? "Films" : "Anime & Series"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {entertainmentItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.trailerEmbedUrl) {
                        setActiveItem({
                          id: item.id,
                          kind: "video",
                          format: "video",
                          title: item.title,
                          creator: item.subtitle,
                          thumbnailUrl: item.backdropUrl || item.posterUrl,
                          durationLabel: item.score || "Trailer",
                          viewCount: "",
                          embedUrl: item.trailerEmbedUrl,
                          watchUrl: item.trailerEmbedUrl,
                        });
                      }
                    }}
                    className="group text-left rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] transition hover:border-[#686c82]"
                  >
                    <div className="relative aspect-[2/3] w-full bg-zinc-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.posterUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      {item.score && (
                        <span className="absolute top-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-green-400">
                          {item.score}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-xs font-bold text-white">{item.title}</p>
                      <p className="truncate text-[11px] text-zinc-400">{item.subtitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {discoverItems.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-white mb-3">
                {category === "music"
                  ? "Trending Music & Videos"
                  : category === "podcasts"
                  ? "Podcasts & DJ Mixes"
                  : "Trailers & Streams"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {discoverItems.map((item) => (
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
            </section>
          )}
        </div>
      )}

      <DiscoverPlayerModal item={activeItem} onClose={() => setActiveItem(null)} />
    </div>
  );
}
