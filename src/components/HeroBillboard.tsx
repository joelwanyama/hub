"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowCounterClockwise,
  Info,
  Play,
  SpeakerHigh,
  SpeakerSlash,
} from "@phosphor-icons/react";
import { CatalogTitle } from "@/lib/types";
import { useHub } from "@/lib/store";

interface HeroBillboardProps {
  title: CatalogTitle;
  compact?: boolean;
}

export function HeroBillboard({ title, compact = false }: HeroBillboardProps) {
  const { activeProfile, getWatchProgress, openDetailModal } = useHub();
  const videoRef = useRef<HTMLVideoElement>(null);

  const [showVideo, setShowVideo] = useState(false);
  const [muted, setMuted] = useState(true);
  const [ended, setEnded] = useState(false);

  const progress = getWatchProgress(title.id);
  const playHref = progress?.episodeId
    ? `/watch/${title.id}?ep=${progress.episodeId}`
    : `/watch/${title.id}`;

  useEffect(() => {
    setShowVideo(false);
    setEnded(false);
    setMuted(true);

    if (!activeProfile.autoplayPreviews) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const timer = window.setTimeout(() => {
      setShowVideo(true);
    }, 1100);

    return () => window.clearTimeout(timer);
  }, [title.id, activeProfile.autoplayPreviews]);

  useEffect(() => {
    const vid = videoRef.current;
    if (!vid || !showVideo) return;
    vid.muted = muted;
    vid.play().catch(() => {
      // Autoplay fallback stays on crisp key-art backdrop
      setShowVideo(false);
    });
  }, [showVideo, muted]);

  const handleReplay = () => {
    const vid = videoRef.current;
    setEnded(false);
    setShowVideo(true);
    if (vid) {
      vid.currentTime = 0;
      vid.play().catch(() => {});
    }
  };

  return (
    <section
      aria-label={`Featured: ${title.title}`}
      className={`relative w-full overflow-hidden select-none ${
        compact ? "min-h-[58dvh] md:min-h-[64dvh]" : "min-h-[76dvh] md:min-h-[84dvh]"
      } flex items-end`}
    >
      {/* Key-Art Cinema Backdrop */}
      <img
        src={title.backdropUrl}
        alt={title.title}
        className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-700 ${
          showVideo && !ended ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* Live Ambient Preview Video */}
      {showVideo && !ended && (
        <video
          ref={videoRef}
          src={title.videoUrl}
          poster={title.backdropUrl}
          muted={muted}
          playsInline
          preload="metadata"
          onEnded={() => setEnded(true)}
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
      )}

      {/* Atmospheric Edge & Bottom Vignettes */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#0b0b0f]/95 via-[#0b0b0f]/55 to-transparent"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-[#0b0b0f] via-[#0b0b0f]/25 to-[#0b0b0f]/40"
      />

      {/* Content Lockup */}
      <div className="relative z-10 w-full mx-auto max-w-[1600px] px-4 md:px-10 pb-20 md:pb-28 pt-28 flex items-end justify-between gap-6">
        <div className="max-w-xl">
          <div className="inline-flex items-center gap-2 mb-3">
            <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#c81824] text-white text-[11px] font-black">
              H
            </span>
            <span className="text-xs font-bold uppercase tracking-[0.22em] text-[#a6a9b8]">
              {title.kind === "series" ? "Hub Original Series" : "Hub Original Film"}
            </span>
            {title.top10Rank && (
              <span className="ml-1 px-2 py-0.5 rounded bg-[#c81824] text-white text-[11px] font-bold">
                #{title.top10Rank} Today
              </span>
            )}
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#f4f4f7] leading-[1.04]">
            {title.title}
          </h1>

          <div className="mt-3 flex flex-wrap items-center gap-2.5 text-sm text-[#a6a9b8]">
            <span className="font-semibold text-[#4ade80]">{title.matchScore}% Match</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{title.releaseYear}</span>
            <span aria-hidden="true">·</span>
            <span className="px-1.5 py-0.5 rounded border border-[#686c82] text-xs font-semibold text-[#f4f4f7]">
              {title.maturityRating}
            </span>
            <span aria-hidden="true">·</span>
            <span>{title.runtimeLabel}</span>
            <span className="hidden sm:inline px-1.5 py-0.5 rounded bg-[#1d1e26] border border-[#2a2b36] text-[11px] font-semibold text-[#f4f4f7]">
              {title.qualityBadge} · {title.audioBadge}
            </span>
          </div>

          <p className="mt-3.5 text-sm sm:text-base text-[#f4f4f7]/90 leading-relaxed line-clamp-3">
            {title.synopsis}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href={playHref}
              className="hub-press inline-flex items-center gap-2.5 px-6 py-2.5 rounded-md bg-[#f4f4f7] hover:bg-white text-[#0b0b0f] text-sm sm:text-base font-bold shadow-lg"
            >
              <Play size={20} weight="fill" />
              <span>{progress && progress.positionSec > 1 ? "Resume" : "Play"}</span>
            </Link>

            <button
              type="button"
              onClick={() => openDetailModal(title.id)}
              className="hub-press inline-flex items-center gap-2.5 px-5 py-2.5 rounded-md bg-[#272933]/85 hover:bg-[#272933] text-[#f4f4f7] text-sm sm:text-base font-semibold backdrop-blur-sm border border-[#2a2b36]"
            >
              <Info size={20} weight="bold" />
              <span>More Info</span>
            </button>
          </div>
        </div>

        {/* Right Side Mute / Replay + Maturity Bar */}
        <div className="hidden sm:flex items-center gap-3 shrink-0 mb-2">
          {showVideo && !ended && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Unmute hero preview" : "Mute hero preview"}
              className="hub-press w-10 h-10 rounded-full border border-[#686c82] bg-[#0b0b0f]/60 hover:bg-[#1d1e26] text-[#f4f4f7] flex items-center justify-center backdrop-blur-sm"
            >
              {muted ? <SpeakerSlash size={18} weight="bold" /> : <SpeakerHigh size={18} weight="bold" />}
            </button>
          )}
          {ended && (
            <button
              type="button"
              onClick={handleReplay}
              aria-label="Replay hero preview"
              className="hub-press w-10 h-10 rounded-full border border-[#686c82] bg-[#0b0b0f]/60 hover:bg-[#1d1e26] text-[#f4f4f7] flex items-center justify-center backdrop-blur-sm"
            >
              <ArrowCounterClockwise size={18} weight="bold" />
            </button>
          )}
          <div className="pl-3 pr-5 py-1.5 bg-[#0b0b0f]/75 border-l-4 border-[#f4f4f7] text-xs font-bold tracking-wide text-[#f4f4f7] backdrop-blur-sm">
            {title.maturityRating}
          </div>
        </div>
      </div>
    </section>
  );
}
