"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { BookmarkSimple, Play, Trash } from "@phosphor-icons/react";
import { useHub } from "@/lib/store";
import { MediaCard } from "@/components/MediaCard";
import { formatClock } from "@/lib/catalog";

export default function MyListPage() {
  const {
    activeProfile,
    activeState,
    accessibleCatalog,
    removeWatchProgress,
  } = useHub();

  const listTitles = useMemo(
    () =>
      activeState.myList
        .map((id) => accessibleCatalog.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [activeState.myList, accessibleCatalog]
  );

  const continueItems = useMemo(() => {
    return Object.values(activeState.continueWatching)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((entry) => ({
        entry,
        title: accessibleCatalog.find((t) => t.id === entry.titleId),
      }))
      .filter((x): x is { entry: NonNullable<typeof x.entry>; title: NonNullable<typeof x.title> } =>
        Boolean(x.title)
      );
  }, [activeState.continueWatching, accessibleCatalog]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 md:px-10 pt-24 pb-16 space-y-12">
      <section className="space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#f4f4f7]">
              My List
            </h1>
            <p className="text-sm text-[#a6a9b8] mt-1">
              Saved titles for {activeProfile.name}
            </p>
          </div>
          <Link
            href="/"
            className="text-sm font-semibold text-[#a6a9b8] hover:text-[#f4f4f7]"
          >
            Browse Catalog
          </Link>
        </div>

        {listTitles.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {listTitles.map((t) => (
              <div key={t.id} className="[&>div]:w-full">
                <MediaCard title={t} />
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-[#14141a] border border-[#2a2b36] p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#1d1e26] mx-auto flex items-center justify-center text-[#a6a9b8]">
              <BookmarkSimple size={24} weight="bold" />
            </div>
            <h2 className="text-lg font-bold text-[#f4f4f7]">Your list is empty</h2>
            <p className="text-sm text-[#a6a9b8] max-w-md mx-auto">
              Select the plus button on any series or film card to queue it here for later.
            </p>
            <Link
              href="/"
              className="hub-press inline-flex px-5 py-2 rounded-md bg-[#f4f4f7] text-[#0b0b0f] text-sm font-bold"
            >
              Discover Titles
            </Link>
          </div>
        )}
      </section>

      {continueItems.length > 0 && (
        <section className="space-y-4 border-t border-[#2a2b36] pt-10">
          <h2 className="text-xl font-bold text-[#f4f4f7]">Watch Progress History</h2>
          <div className="divide-y divide-[#2a2b36] rounded-xl bg-[#14141a] border border-[#2a2b36] overflow-hidden">
            {continueItems.map(({ entry, title }) => {
              const pct = Math.round((entry.positionSec / entry.durationSec) * 100);
              const href = entry.episodeId
                ? `/watch/${title.id}?ep=${entry.episodeId}`
                : `/watch/${title.id}`;
              return (
                <div
                  key={title.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#1d1e26]/70 transition-colors"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <img
                      src={title.backdropUrl}
                      alt={title.title}
                      className="w-28 aspect-video rounded object-cover border border-[#2a2b36] shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#f4f4f7] truncate">{title.title}</h3>
                      <p className="text-xs text-[#a6a9b8] mt-1 tabular-nums">
                        Paused at {formatClock(entry.positionSec)} of {formatClock(entry.durationSec)} ({pct}%)
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <Link
                      href={href}
                      className="hub-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#f4f4f7] text-[#0b0b0f] text-xs font-bold"
                    >
                      <Play size={14} weight="fill" />
                      <span>Resume</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeWatchProgress(title.id)}
                      aria-label={`Clear progress for ${title.title}`}
                      className="hub-press p-2 rounded-md border border-[#2a2b36] text-[#a6a9b8] hover:text-[#ef4444] hover:border-[#ef4444]"
                    >
                      <Trash size={15} weight="bold" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
