"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Heart,
  Play,
  Plus,
  SpeakerHigh,
  SpeakerSlash,
  ThumbsUp,
  X,
} from "@phosphor-icons/react";
import { useHub } from "@/lib/store";
import { getSimilarTitles } from "@/lib/catalog";

export function DetailModal() {
  const router = useRouter();
  const {
    detailModalTitle,
    closeDetailModal,
    accessibleCatalog,
    isInMyList,
    toggleMyList,
    getRating,
    setRating,
    getWatchProgress,
    openDetailModal,
  } = useHub();

  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState(1);

  useEffect(() => {
    setSelectedSeason(1);
    setMuted(true);
  }, [detailModalTitle?.id]);

  useEffect(() => {
    if (!detailModalTitle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDetailModal();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [detailModalTitle, closeDetailModal]);

  const seasons = useMemo(() => {
    if (!detailModalTitle?.episodes) return [];
    const nums = Array.from(new Set(detailModalTitle.episodes.map((e) => e.seasonNumber))).sort(
      (a, b) => a - b
    );
    return nums;
  }, [detailModalTitle]);

  const visibleEpisodes = useMemo(() => {
    if (!detailModalTitle?.episodes) return [];
    return detailModalTitle.episodes.filter((e) => e.seasonNumber === selectedSeason);
  }, [detailModalTitle, selectedSeason]);

  const similarTitles = useMemo(() => {
    if (!detailModalTitle) return [];
    return getSimilarTitles(detailModalTitle, accessibleCatalog);
  }, [detailModalTitle, accessibleCatalog]);

  if (!detailModalTitle) return null;

  const title = detailModalTitle;
  const inList = isInMyList(title.id);
  const rating = getRating(title.id);
  const progress = getWatchProgress(title.id);
  const playHref = progress?.episodeId
    ? `/watch/${title.id}?ep=${progress.episodeId}`
    : `/watch/${title.id}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title.title}
      className="fixed inset-0 z-50 overflow-y-auto bg-[#0b0b0f]/80 backdrop-blur-sm flex items-start justify-center p-2 sm:p-6 md:p-10"
      onClick={closeDetailModal}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl rounded-xl overflow-hidden bg-[#14141a] border border-[#2a2b36] shadow-[0_20px_48px_rgba(0,0,0,0.72)] my-auto"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={closeDetailModal}
          aria-label="Close details"
          className="hub-press absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#0b0b0f]/80 hover:bg-[#1d1e26] border border-[#686c82] text-[#f4f4f7] flex items-center justify-center"
        >
          <X size={18} weight="bold" />
        </button>

        {/* Top Preview Banner */}
        <div className="relative aspect-video w-full bg-[#0b0b0f]">
          <video
            ref={videoRef}
            src={title.videoUrl}
            poster={title.backdropUrl}
            autoPlay
            loop
            muted={muted}
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#14141a] via-[#14141a]/25 to-transparent" />

          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex items-end justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 mb-2">
                <span className="w-4 h-4 rounded bg-[#c81824] text-white text-[10px] font-black inline-flex items-center justify-center">
                  H
                </span>
                <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#a6a9b8]">
                  {title.kind === "series" ? "Series" : "Film"}
                </span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#f4f4f7]">
                {title.title}
              </h2>

              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <Link
                  href={playHref}
                  onClick={closeDetailModal}
                  className="hub-press inline-flex items-center gap-2 px-5 py-2 rounded-md bg-[#f4f4f7] hover:bg-white text-[#0b0b0f] text-sm font-bold"
                >
                  <Play size={18} weight="fill" />
                  <span>{progress && progress.positionSec > 1 ? "Resume" : "Play"}</span>
                </Link>

                <button
                  type="button"
                  onClick={() => toggleMyList(title.id)}
                  aria-label={inList ? "Remove from My List" : "Add to My List"}
                  title={inList ? "Remove from My List" : "Add to My List"}
                  className="hub-press w-9 h-9 rounded-full border border-[#686c82] hover:border-[#f4f4f7] bg-[#1d1e26]/85 text-[#f4f4f7] flex items-center justify-center"
                >
                  {inList ? <Check size={16} weight="bold" /> : <Plus size={16} weight="bold" />}
                </button>

                <button
                  type="button"
                  onClick={() => setRating(title.id, "up")}
                  aria-label="Like title"
                  title="I like this"
                  className={`hub-press w-9 h-9 rounded-full border flex items-center justify-center ${
                    rating === "up"
                      ? "border-[#f4f4f7] bg-[#f4f4f7] text-[#0b0b0f]"
                      : "border-[#686c82] hover:border-[#f4f4f7] bg-[#1d1e26]/85 text-[#f4f4f7]"
                  }`}
                >
                  <ThumbsUp size={16} weight={rating === "up" ? "fill" : "bold"} />
                </button>

                <button
                  type="button"
                  onClick={() => setRating(title.id, "double_up")}
                  aria-label="Love title"
                  title="Love this"
                  className={`hub-press w-9 h-9 rounded-full border flex items-center justify-center ${
                    rating === "double_up"
                      ? "border-[#c81824] bg-[#c81824] text-white"
                      : "border-[#686c82] hover:border-[#f4f4f7] bg-[#1d1e26]/85 text-[#f4f4f7]"
                  }`}
                >
                  <Heart size={16} weight={rating === "double_up" ? "fill" : "bold"} />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute preview" : "Mute preview"}
              className="hub-press w-9 h-9 rounded-full border border-[#686c82] bg-[#0b0b0f]/75 text-[#f4f4f7] flex items-center justify-center shrink-0"
            >
              {muted ? <SpeakerSlash size={16} weight="bold" /> : <SpeakerHigh size={16} weight="bold" />}
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-8 space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5 text-sm text-[#a6a9b8]">
                <span className="font-bold text-[#4ade80]">{title.matchScore}% Match</span>
                <span className="tabular-nums">{title.releaseYear}</span>
                <span>{title.runtimeLabel}</span>
                <span className="px-1.5 py-0.5 rounded border border-[#686c82] text-xs font-semibold text-[#f4f4f7]">
                  {title.maturityRating}
                </span>
                <span className="px-1.5 py-0.5 rounded border border-[#2a2b36] bg-[#1d1e26] text-xs font-semibold text-[#f4f4f7]">
                  {title.qualityBadge}
                </span>
                <span className="px-1.5 py-0.5 rounded border border-[#2a2b36] bg-[#1d1e26] text-xs font-semibold text-[#f4f4f7]">
                  {title.audioBadge}
                </span>
              </div>
              <p className="text-sm sm:text-base text-[#f4f4f7] leading-relaxed">
                {title.synopsis}
              </p>
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <p className="text-[#a6a9b8]">
                <span className="text-[#a6a9b8]">Cast: </span>
                <span className="text-[#f4f4f7]">{title.cast.join(", ")}</span>
              </p>
              <p className="text-[#a6a9b8]">
                <span className="text-[#a6a9b8]">Genres: </span>
                <span className="text-[#f4f4f7]">{title.genres.join(", ")}</span>
              </p>
              <p className="text-[#a6a9b8]">
                <span className="text-[#a6a9b8]">This {title.kind} is: </span>
                <span className="text-[#f4f4f7]">{title.moodTags.join(", ")}</span>
              </p>
            </div>
          </div>

          {/* Series Episodes Picker */}
          {title.episodes && title.episodes.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4 border-b border-[#2a2b36] pb-3">
                <h3 className="text-lg font-bold text-[#f4f4f7]">Episodes</h3>
                {seasons.length > 1 ? (
                  <select
                    aria-label="Select season"
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(Number(e.target.value))}
                    className="px-3 py-1.5 rounded-md bg-[#1d1e26] border border-[#686c82] text-sm font-semibold text-[#f4f4f7]"
                  >
                    {seasons.map((s) => (
                      <option key={s} value={s}>
                        Season {s}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="text-sm text-[#a6a9b8]">Season 1</span>
                )}
              </div>

              <div className="divide-y divide-[#2a2b36]">
                {visibleEpisodes.map((ep) => {
                  const isCurrentEp = progress?.episodeId === ep.id;
                  const pct =
                    isCurrentEp && progress
                      ? Math.round((progress.positionSec / progress.durationSec) * 100)
                      : 0;
                  return (
                    <button
                      key={ep.id}
                      type="button"
                      onClick={() => {
                        closeDetailModal();
                        router.push(`/watch/${title.id}?ep=${ep.id}`);
                      }}
                      className="w-full py-4 px-2 sm:px-3 flex items-center gap-4 text-left rounded-md hover:bg-[#1d1e26] transition-colors group"
                    >
                      <span className="w-6 text-center text-base font-bold text-[#a6a9b8] tabular-nums shrink-0">
                        {ep.episodeNumber}
                      </span>

                      <div className="relative w-28 sm:w-36 aspect-video rounded overflow-hidden bg-[#0b0b0f] border border-[#2a2b36] shrink-0">
                        <img
                          src={ep.thumbnailUrl}
                          alt={ep.name}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 flex items-center justify-center bg-[#0b0b0f]/40 opacity-0 group-hover:opacity-100 transition-opacity">
                          <span className="w-8 h-8 rounded-full bg-[#f4f4f7] text-[#0b0b0f] flex items-center justify-center">
                            <Play size={14} weight="fill" />
                          </span>
                        </div>
                        {pct > 0 && (
                          <div className="absolute inset-x-0 bottom-0 h-1 bg-[#272933]">
                            <div className="h-full bg-[#c81824]" style={{ width: `${pct}%` }} />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-sm font-bold text-[#f4f4f7] truncate">
                            {ep.name}
                            {isCurrentEp && (
                              <span className="ml-2 text-[11px] font-semibold text-[#f43f4c]">
                                Resume
                              </span>
                            )}
                          </p>
                          <span className="text-xs text-[#a6a9b8] tabular-nums shrink-0">
                            {ep.runtimeLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-xs sm:text-sm text-[#a6a9b8] line-clamp-2">
                          {ep.synopsis}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* More Like This */}
          <div className="space-y-4">
            <h3 className="text-lg font-bold text-[#f4f4f7]">More Like This</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
              {similarTitles.map((sim) => (
                <div
                  key={sim.id}
                  className="rounded-lg overflow-hidden bg-[#1d1e26] border border-[#2a2b36] flex flex-col"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => openDetailModal(sim.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        openDetailModal(sim.id);
                      }
                    }}
                    className="relative aspect-video w-full bg-[#0b0b0f] cursor-pointer group"
                  >
                    <img
                      src={sim.backdropUrl}
                      alt={sim.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-[#0b0b0f]/35 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="w-10 h-10 rounded-full bg-[#f4f4f7] text-[#0b0b0f] flex items-center justify-center">
                        <Play size={16} weight="fill" />
                      </span>
                    </div>
                    <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#0b0b0f]/80 text-[10px] font-bold text-[#f4f4f7]">
                      {sim.runtimeLabel}
                    </span>
                  </div>

                  <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#4ade80]">
                          {sim.matchScore}% Match
                        </span>
                        <span className="px-1.5 py-0.5 rounded border border-[#686c82] text-[10px] font-semibold text-[#f4f4f7]">
                          {sim.maturityRating}
                        </span>
                      </div>
                      <h4 className="mt-1.5 text-sm font-bold text-[#f4f4f7]">{sim.title}</h4>
                      <p className="mt-1 text-xs text-[#a6a9b8] line-clamp-3">{sim.synopsis}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
