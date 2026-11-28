"use client";

import React, { Suspense, use } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft } from "@phosphor-icons/react";
import { getTitleById } from "@/lib/catalog";
import { TheaterPlayer } from "@/components/TheaterPlayer";

function WatchInner({ id }: { id: string }) {
  const searchParams = useSearchParams();
  const epId = searchParams.get("ep");
  const title = getTitleById(id);

  if (!title) {
    return (
      <div className="min-h-[100dvh] bg-[#0b0b0f] text-[#f4f4f7] flex flex-col items-center justify-center px-6 text-center gap-4">
        <h1 className="text-2xl font-bold">Title unavailable</h1>
        <p className="text-sm text-[#a6a9b8]">
          The requested stream could not be found in the current Hub catalog.
        </p>
        <Link
          href="/"
          className="hub-press inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#f4f4f7] text-[#0b0b0f] text-sm font-bold"
        >
          <ArrowLeft size={16} weight="bold" />
          <span>Return to Home</span>
        </Link>
      </div>
    );
  }

  return <TheaterPlayer title={title} initialEpisodeId={epId} />;
}

export default function WatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#0b0b0f]" />}>
      <WatchInner id={id} />
    </Suspense>
  );
}
