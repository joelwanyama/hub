"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { DiscoverItem } from "@/app/api/discover/route";
import { MY_LIST_CHANGED_EVENT, getSavedList, toggleSavedList } from "@/lib/myList";
import { useGlobalPlayer } from "@/components/GlobalPlayerContext";

export default function MyListPage() {
  const { playItem } = useGlobalPlayer();
  const [items, setItems] = useState<DiscoverItem[]>([]);

  useEffect(() => {
    const refresh = () => setItems(getSavedList());
    refresh();
    window.addEventListener(MY_LIST_CHANGED_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener(MY_LIST_CHANGED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  const handleRemove = (item: DiscoverItem) => {
    toggleSavedList(item);
    setItems(getSavedList());
  };

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <h1 className="text-2xl md:text-3xl font-extrabold text-white mb-2">My List</h1>
      <p className="text-sm text-zinc-400 mb-8">
        Your saved music, DJ mixes, podcasts, playlists, films, series, anime, sports and live TV.
      </p>

      {items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#14141a] p-10 text-center">
          <p className="text-sm text-zinc-400">
            Your list is empty. Open any item and click &ldquo;+ My List&rdquo; to save it here.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-[#e50914] px-5 py-2 text-xs font-bold text-white"
          >
            Discover Content
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="group rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a]"
            >
              <button
                type="button"
                onClick={() => {
                  if (item.id.startsWith("sports-")) {
                    try { const url = new URL(item.watchUrl); if (url.origin === "https://www.camel1.tv" && url.pathname.startsWith("/football/match-")) window.open(url.href, "_blank", "noopener,noreferrer"); } catch { /* invalid stored URL */ }
                  } else playItem(item, items);
                }}
                className="w-full text-left"
              >
                <div className="relative aspect-video w-full bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {item.id.startsWith("sports-") ? <div className="flex h-full items-center justify-center text-5xl" aria-hidden="true">⚽</div> : <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  />}
                  <span className="absolute top-2 left-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    {item.format}
                  </span>
                </div>
                <div className="p-2.5">
                  <p className="line-clamp-2 text-xs font-bold text-white">{item.title}</p>
                  <p className="truncate text-[11px] text-zinc-400 mt-0.5">{item.creator}</p>
                </div>
              </button>
              <div className="px-2.5 pb-2.5">
                <button
                  type="button"
                  onClick={() => handleRemove(item)}
                  className="w-full rounded bg-white/5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-white/15"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
