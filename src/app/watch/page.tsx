"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function WatchInner() {
  const searchParams = useSearchParams();
  const v = searchParams.get("v");
  const list = searchParams.get("list");
  const title = searchParams.get("title") || "Now Playing";

  const embedUrl = list
    ? `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(list)}&autoplay=1`
    : v
    ? `https://www.youtube.com/embed/${encodeURIComponent(v)}?autoplay=1&rel=0`
    : null;

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-20 pb-16 px-4 md:px-10 mx-auto max-w-6xl">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-lg md:text-2xl font-bold text-white truncate">{title}</h1>
        <Link
          href="/"
          className="rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
        >
          ← Back to Hub
        </Link>
      </div>

      {embedUrl ? (
        <div className="aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl">
          <iframe
            src={embedUrl}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full border-0"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-white/10 bg-zinc-950 p-10 text-center">
          <p className="text-sm text-zinc-400">No video or playlist specified.</p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-[#e50914] px-5 py-2 text-xs font-bold text-white"
          >
            Browse Hub
          </Link>
        </div>
      )}
    </div>
  );
}

export default function WatchQueryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#0b0b0f] pt-24 px-4 text-zinc-400 text-sm">
          Loading player...
        </div>
      }
    >
      <WatchInner />
    </Suspense>
  );
}
