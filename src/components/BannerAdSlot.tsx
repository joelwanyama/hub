"use client";

import React from "react";

interface BannerAdSlotProps {
  slotId: string;
  variant?: "leaderboard" | "inline";
  sponsorTitle?: string;
  sponsorCopy?: string;
  sponsorCta?: string;
  sponsorHref?: string;
}

export function BannerAdSlot({
  slotId,
  variant = "leaderboard",
  sponsorTitle = "Your Brand on Hub",
  sponsorCopy = "Reach music, podcast, and mix listeners across Africa & beyond with non-intrusive native banners.",
  sponsorCta = "Advertise Here",
  sponsorHref = "#advertise",
}: BannerAdSlotProps) {
  return (
    <div
      data-ad-slot={slotId}
      className={`mx-auto w-full px-4 md:px-12 ${
        variant === "leaderboard" ? "max-w-5xl my-6" : "max-w-6xl my-8"
      }`}
    >
      <div className="relative flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 rounded-lg border border-white/10 bg-gradient-to-r from-zinc-900/90 via-zinc-900/70 to-zinc-800/60 px-4 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-3 min-w-0">
          <span className="shrink-0 rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
            Sponsored
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-white">{sponsorTitle}</p>
            <p className="truncate text-xs text-zinc-400">{sponsorCopy}</p>
          </div>
        </div>
        <a
          href={sponsorHref}
          onClick={(e) => {
            if (sponsorHref === "#advertise") e.preventDefault();
          }}
          className="shrink-0 rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
        >
          {sponsorCta}
        </a>
      </div>
    </div>
  );
}
