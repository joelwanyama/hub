"use client";

import React from "react";
import Link from "next/link";
import { useGlobalPlayer } from "./GlobalPlayerContext";
import { DiscoverPlayerModal } from "./DiscoverPlayerModal";
import { SaveButton } from "./SaveButton";

export function MiniPlayerBar() {
  const { currentItem, isExpanded, setExpanded, playNext, closePlayer } =
    useGlobalPlayer();

  if (!currentItem) return null;

  return (
    <>
      {isExpanded && (
        <DiscoverPlayerModal
          key={currentItem.id}
          item={currentItem}
          onClose={() => setExpanded(false)}
        />
      )}

      {!isExpanded && (
        <div className="fixed bottom-0 inset-x-0 z-40 border-t border-white/15 bg-[#121216]/95 px-4 py-2.5 backdrop-blur-md shadow-2xl">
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
              <Link
                href={`/watch?${
                  currentItem.kind === "playlist"
                    ? `list=${encodeURIComponent(currentItem.id)}`
                    : `v=${encodeURIComponent(currentItem.id)}`
                }&title=${encodeURIComponent(currentItem.title)}`}
                className="hidden sm:inline-block rounded-md border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/10"
              >
                Share
              </Link>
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
