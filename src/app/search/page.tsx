"use client";

import React, { Suspense, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { useHub } from "@/lib/store";
import { getAllGenres, searchCatalog } from "@/lib/catalog";
import { MediaCard } from "@/components/MediaCard";

function SearchInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { accessibleCatalog } = useHub();

  const query = searchParams.get("q") ?? "";
  const results = useMemo(
    () => searchCatalog(query, accessibleCatalog),
    [query, accessibleCatalog]
  );
  const genres = useMemo(() => getAllGenres(accessibleCatalog), [accessibleCatalog]);

  return (
    <div className="mx-auto max-w-[1600px] px-4 md:px-10 pt-24 pb-16 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#f4f4f7]">
            {query.trim() ? `Results for "${query}"` : "Explore Hub Catalog"}
          </h1>
          <p className="text-sm text-[#a6a9b8] mt-1">
            {results.length} {results.length === 1 ? "title" : "titles"} available
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {genres.slice(0, 6).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => router.replace(`/search?q=${encodeURIComponent(g)}`)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                query.toLowerCase() === g.toLowerCase()
                  ? "bg-[#f4f4f7] text-[#0b0b0f] border-[#f4f4f7]"
                  : "bg-[#14141a] text-[#a6a9b8] border-[#2a2b36] hover:text-[#f4f4f7] hover:border-[#686c82]"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {results.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
          {results.map((t) => (
            <div key={t.id} className="[&>div]:w-full">
              <MediaCard title={t} />
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl bg-[#14141a] border border-[#2a2b36] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-[#1d1e26] mx-auto flex items-center justify-center text-[#a6a9b8]">
            <MagnifyingGlass size={24} weight="bold" />
          </div>
          <h2 className="text-lg font-bold text-[#f4f4f7]">
            No titles matched &ldquo;{query}&rdquo;
          </h2>
          <p className="text-sm text-[#a6a9b8] max-w-md mx-auto">
            Try another genre or keyword such as Sci-Fi, Documentary, Crime, Animation, or
            4K.
          </p>
          <button
            type="button"
            onClick={() => router.replace("/search")}
            className="hub-press px-5 py-2 rounded-md bg-[#f4f4f7] text-[#0b0b0f] text-sm font-bold"
          >
            Show All Titles
          </button>
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#0b0b0f]" />}>
      <SearchInner />
    </Suspense>
  );
}
