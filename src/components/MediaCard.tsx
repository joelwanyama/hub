"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CaretDown,
  Check,
  Play,
  Plus,
  ThumbsUp,
  X,
} from "@phosphor-icons/react";
import { CatalogTitle } from "@/lib/types";
import { useHub } from "@/lib/store";
import { formatClock, getEpisode } from "@/lib/catalog";

interface MediaCardProps {
  title: CatalogTitle;
  variant?: "standard" | "continue" | "top10";
  edge?: "left" | "center" | "right";
}

interface AnchorBox {
  top: number;
  left: number;
  width: number;
}

export function MediaCard({ title, variant = "standard" }: MediaCardProps) {
  const router = useRouter();
  const {
    isInMyList,
    toggleMyList,
    getRating,
    setRating,
    getWatchProgress,
    removeWatchProgress,
    openDetailModal,
  } = useHub();

  const cardRef = useRef<HTMLDivElement>(null);
  const hoverTimerRef = useRef<number | null>(null);
  const leaveTimerRef = useRef<number | null>(null);

  const [anchor, setAnchor] = useState<AnchorBox | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
      if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  // Dismiss hover portal on scroll so it never drifts away from its row
  useEffect(() => {
    if (!anchor) return;
    const dismiss = () => setAnchor(null);
    window.addEventListener("scroll", dismiss, { passive: true });
    return () => window.removeEventListener("scroll", dismiss);
  }, [anchor]);

  const inList = isInMyList(title.id);
  const rating = getRating(title.id);
  const progress = getWatchProgress(title.id);
  const activeEpisode = progress?.episodeId
    ? getEpisode(title, progress.episodeId)
    : title.episodes?.[0];

  const playHref =
    variant === "continue" && progress?.episodeId
      ? `/watch/${title.id}?ep=${progress.episodeId}`
      : `/watch/${title.id}`;

  const progressPct = progress
    ? Math.min(98, Math.max(4, Math.round((progress.positionSec / progress.durationSec) * 100)))
    : 0;

  const scheduleOpen = () => {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    if (anchor) return;
    if (hoverTimerRef.current) window.clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = window.setTimeout(() => {
      if (typeof window === "undefined" || window.innerWidth < 768) return;
      const el = cardRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const popWidth = Math.round(rect.width * 1.18);
      const centerShift = (popWidth - rect.width) / 2;
      const rawLeft = rect.left - centerShift;
      const clampedLeft = Math.max(16, Math.min(window.innerWidth - popWidth - 16, rawLeft));
      const rawTop = rect.top - 26;
      const clampedTop = Math.max(72, rawTop);
      setAnchor({
        top: clampedTop,
        left: clampedLeft,
        width: popWidth,
      });
    }, 240);
  };

  const scheduleClose = () => {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      setAnchor(null);
    }, 90);
  };

  if (variant === "top10") {
    return (
      <div className="relative shrink-0 w-[210px] sm:w-[235px] flex items-end select-none group">
        <div
          aria-hidden="true"
          className="top10-rank-num text-[124px] sm:text-[148px] w-[82px] sm:w-[96px] text-right pr-1 shrink-0 pointer-events-none"
        >
          {title.top10Rank}
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => openDetailModal(title.id)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openDetailModal(title.id);
            }
          }}
          aria-label={`${title.title}, ranked #${title.top10Rank}. Open details`}
          className="relative -ml-4 w-[140px] sm:w-[154px] aspect-[2/3] rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-transform duration-200 ease-out group-hover:scale-[1.04] group-hover:border-[#686c82]"
        >
          <img
            src={title.posterUrl}
            alt={title.title}
            loading="lazy"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/75 to-transparent">
            <span className="inline-block px-1.5 py-0.5 rounded bg-[#c81824] text-white text-[10px] font-bold mb-1">
              TOP 10
            </span>
            <p className="text-xs font-bold text-[#f4f4f7] line-clamp-1">{title.title}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={cardRef}
      className="relative shrink-0 w-[230px] sm:w-[260px] lg:w-[285px] select-none"
      onMouseEnter={scheduleOpen}
      onMouseLeave={scheduleClose}
    >
      {/* Base Tile */}
      <div
        role="button"
        tabIndex={0}
        onClick={() =>
          variant === "continue" ? router.push(playHref) : openDetailModal(title.id)
        }
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            variant === "continue" ? router.push(playHref) : openDetailModal(title.id);
          }
        }}
        aria-label={
          variant === "continue"
            ? `Resume ${title.title}`
            : `${title.title}, ${title.genres.join(", ")}. View details`
        }
        className="relative aspect-video w-full rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] shadow-[0_8px_24px_rgba(0,0,0,0.45)] transition-colors duration-200 hover:border-[#686c82]"
      >
        <img
          src={title.backdropUrl}
          alt={title.title}
          loading="lazy"
          className="w-full h-full object-cover"
        />

        <div className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f]/90 via-transparent to-[#0b0b0f]/20" />

        <span className="absolute top-2 left-2 inline-flex items-center justify-center w-5 h-5 rounded bg-[#c81824] text-white text-[10px] font-black shadow">
          H
        </span>

        {title.isNewRelease && variant !== "continue" && (
          <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-[#0b0b0f]/80 border border-[#2a2b36] text-[10px] font-bold uppercase tracking-wider text-[#f4f4f7]">
            New
          </span>
        )}

        {variant === "continue" && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="w-11 h-11 rounded-full bg-[#0b0b0f]/75 border border-[#f4f4f7]/80 flex items-center justify-center text-[#f4f4f7] shadow-lg">
              <Play size={18} weight="fill" />
            </span>
          </div>
        )}

        <div className="absolute inset-x-0 bottom-0 p-2.5">
          <p className="text-sm font-bold text-[#f4f4f7] truncate">{title.title}</p>
          {variant === "continue" && progress && (
            <p className="text-[11px] text-[#a6a9b8] truncate mt-0.5 tabular-nums">
              {activeEpisode
                ? `S${activeEpisode.seasonNumber} E${activeEpisode.episodeNumber} · ${activeEpisode.name}`
                : `${formatClock(progress.positionSec)} of ${formatClock(progress.durationSec)}`}
            </p>
          )}
        </div>

        {variant === "continue" && progress && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-[#272933]">
            <div
              className="h-full bg-[#c81824] transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        )}
      </div>

      {/* Viewport Portal Hover-Intent Preview Card (zero carousel clipping) */}
      {mounted &&
        anchor &&
        createPortal(
          <div
            onMouseEnter={() => {
              if (leaveTimerRef.current) {
                window.clearTimeout(leaveTimerRef.current);
                leaveTimerRef.current = null;
              }
            }}
            onMouseLeave={scheduleClose}
            style={{
              position: "fixed",
              top: anchor.top,
              left: anchor.left,
              width: anchor.width,
              zIndex: 45,
            }}
            className="rounded-lg overflow-hidden bg-[#1d1e26] border border-[#686c82]/70 shadow-[0_20px_48px_rgba(0,0,0,0.82)] transition-transform duration-150 ease-out"
          >
            <div
              onClick={() => {
                setAnchor(null);
                router.push(playHref);
              }}
              className="relative aspect-video w-full cursor-pointer bg-[#0b0b0f]"
            >
              <img
                src={title.backdropUrl}
                alt={title.title}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1d1e26] via-transparent to-transparent" />
              <span className="absolute top-2.5 left-2.5 inline-flex items-center justify-center w-5 h-5 rounded bg-[#c81824] text-white text-[10px] font-black shadow">
                H
              </span>
              <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between">
                <p className="text-sm font-extrabold text-[#f4f4f7] truncate">{title.title}</p>
              </div>
            </div>

            <div className="p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Link
                    href={playHref}
                    onClick={() => setAnchor(null)}
                    aria-label={`Play ${title.title}`}
                    className="hub-press w-8 h-8 rounded-full bg-[#f4f4f7] hover:bg-white text-[#0b0b0f] flex items-center justify-center"
                  >
                    <Play size={15} weight="fill" />
                  </Link>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMyList(title.id);
                    }}
                    aria-label={inList ? `Remove ${title.title} from My List` : `Add ${title.title} to My List`}
                    title={inList ? "Remove from My List" : "Add to My List"}
                    className="hub-press w-8 h-8 rounded-full border border-[#686c82] hover:border-[#f4f4f7] bg-[#14141a] text-[#f4f4f7] flex items-center justify-center"
                  >
                    {inList ? <Check size={14} weight="bold" /> : <Plus size={14} weight="bold" />}
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setRating(title.id, "up");
                    }}
                    aria-label={`Rate ${title.title}`}
                    title="I like this"
                    className={`hub-press w-8 h-8 rounded-full border flex items-center justify-center ${
                      rating === "up" || rating === "double_up"
                        ? "border-[#f4f4f7] bg-[#f4f4f7] text-[#0b0b0f]"
                        : "border-[#686c82] hover:border-[#f4f4f7] bg-[#14141a] text-[#f4f4f7]"
                    }`}
                  >
                    <ThumbsUp size={14} weight={rating ? "fill" : "bold"} />
                  </button>

                  {variant === "continue" && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAnchor(null);
                        removeWatchProgress(title.id);
                      }}
                      aria-label={`Remove ${title.title} from Continue Watching`}
                      title="Remove from row"
                      className="hub-press w-8 h-8 rounded-full border border-[#686c82] hover:border-[#f4f4f7] bg-[#14141a] text-[#a6a9b8] hover:text-[#f4f4f7] flex items-center justify-center"
                    >
                      <X size={13} weight="bold" />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAnchor(null);
                    openDetailModal(title.id);
                  }}
                  aria-label={`More info about ${title.title}`}
                  title="Episodes & More Info"
                  className="hub-press w-8 h-8 rounded-full border border-[#686c82] hover:border-[#f4f4f7] bg-[#14141a] text-[#f4f4f7] flex items-center justify-center"
                >
                  <CaretDown size={14} weight="bold" />
                </button>
              </div>

              <div className="flex items-center gap-2 text-xs font-medium text-[#a6a9b8]">
                <span className="font-bold text-[#4ade80]">{title.matchScore}% Match</span>
                <span className="px-1.5 py-0.2 rounded border border-[#686c82] text-[#f4f4f7] text-[10px]">
                  {title.maturityRating}
                </span>
                <span>{title.runtimeLabel}</span>
                <span className="px-1 rounded border border-[#2a2b36] text-[10px] text-[#f4f4f7]">
                  {title.qualityBadge}
                </span>
              </div>

              <p className="text-xs text-[#f4f4f7]/90 truncate">
                {title.genres.slice(0, 3).join(" · ")}
              </p>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
