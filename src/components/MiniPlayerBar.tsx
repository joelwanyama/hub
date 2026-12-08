"use client";

import React from "react";
import Link from "next/link";
import { useGlobalPlayer } from "./GlobalPlayerContext";
import { usePathname } from "next/navigation";
import { useHub } from "@/lib/store";
import { DiscoverPlayerModal } from "./DiscoverPlayerModal";

export function MiniPlayerBar() {
  const pathname=usePathname();
  const {activeProfile}=useHub();
  const showQuickNav=!activeProfile.isKids&&!pathname.startsWith("/watch")&&!pathname.startsWith("/profiles");
  const { currentItem, isExpanded, setExpanded, playNext, closePlayer } =
    useGlobalPlayer();

  if (!currentItem) return null;
  let watchLink: string | null = null;
  try {
    const url = new URL(currentItem.watchUrl);
    if (url.hostname === "www.youtube.com" || url.hostname === "youtube.com") {
      const list = url.searchParams.get("list");
      const video = url.searchParams.get("v");
      if (currentItem.kind === "playlist" && list && /^[\w-]+$/.test(list)) watchLink = `/watch?list=${encodeURIComponent(list)}&title=${encodeURIComponent(currentItem.title)}`;
      else if (video && /^[\w-]{11}$/.test(video)) watchLink = `/watch?v=${encodeURIComponent(video)}&title=${encodeURIComponent(currentItem.title)}`;
    }
  } catch {}

  return (
    <>
      <DiscoverPlayerModal
        key={currentItem.id}
        item={currentItem}
        expanded={isExpanded}
        onClose={closePlayer}
        onMinimize={() => setExpanded(false)}
      />

      {!isExpanded && (
        <div className={`fixed ${showQuickNav ? "bottom-[calc(3.5rem+env(safe-area-inset-bottom))] md:bottom-0" : "bottom-0"} inset-x-0 z-40 border-t border-white/15 bg-[#121216]/95 px-4 py-2.5 backdrop-blur-md shadow-2xl`}>
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="flex items-center gap-3 min-w-0 text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={currentItem.thumbnailUrl}
                alt={currentItem.title}
                className="h-10 w-16 shrink-0 rounded object-cover border border-white/10"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {currentItem.title}
                </p>
                <p className="truncate text-[11px] text-zinc-400">
                  {currentItem.creator} · {currentItem.format.toUpperCase()}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              {watchLink && <Link href={watchLink} className="hidden sm:inline-block rounded-md border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/10">Open watch page</Link>}
              <button
                type="button"
                onClick={playNext}
                className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
              >
                Next ⏭
              </button>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="rounded-md bg-[#e50914] px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
              >
                Expand
              </button>
              <button
                type="button"
                onClick={closePlayer}
                aria-label="Close mini player"
                className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
