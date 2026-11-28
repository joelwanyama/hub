"use client";

import React, { use, useMemo, useState } from "react";
import { GridFour, Rows } from "@phosphor-icons/react";
import { useHub } from "@/lib/store";
import { getAllGenres } from "@/lib/catalog";
import { HeroBillboard } from "@/components/HeroBillboard";
import { CarouselRow } from "@/components/CarouselRow";
import { MediaCard } from "@/components/MediaCard";

const CATEGORY_META: Record<string, { heading: string; filter: "series" | "films" | "new" }> = {
  series: { heading: "Series", filter: "series" },
  films: { heading: "Films", filter: "films" },
  "new-popular": { heading: "New & Popular", filter: "new" },
};

export default function CategoryBrowsePage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = use(params);
  const { accessibleCatalog } = useHub();

  const meta = CATEGORY_META[category] ?? { heading: "Browse", filter: "new" };
  const [selectedGenre, setSelectedGenre] = useState<string>("All");
  const [viewMode, setViewMode] = useState<"rows" | "grid">("rows");

  const baseTitles = useMemo(() => {
    if (meta.filter === "series") return accessibleCatalog.filter((t) => t.kind === "series");
    if (meta.filter === "films") return accessibleCatalog.filter((t) => t.kind === "film");
    return accessibleCatalog.filter((t) => t.isNewRelease || typeof t.top10Rank === "number");
  }, [accessibleCatalog, meta.filter]);

  const genres = useMemo(() => getAllGenres(baseTitles), [baseTitles]);

  const filteredTitles = useMemo(() => {
    if (selectedGenre === "All") return baseTitles;
    return baseTitles.filter((t) => t.genres.includes(selectedGenre));
  }, [baseTitles, selectedGenre]);

  const heroTitle = filteredTitles[0] ?? accessibleCatalog[0];

  return (
    <div className="pb-16">
      {/* Category Sub-Header Bar */}
      <div className="fixed top-16 inset-x-0 z-30 bg-[#0b0b0f]/80 backdrop-blur-md border-b border-[#2a2b36]/60">
        <div className="mx-auto max-w-[1600px] px-4 md:px-10 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#f4f4f7]">
              {meta.heading}
            </h1>
            <select
              aria-label="Filter by genre"
              value={selectedGenre}
              onChange={(e) => setSelectedGenre(e.target.value)}
              className="px-3 py-1.5 rounded-md bg-[#14141a] border border-[#686c82] text-xs sm:text-sm font-semibold text-[#f4f4f7]"
            >
              <option value="All">All Genres</option>
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center rounded-md border border-[#2a2b36] bg-[#14141a] p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("rows")}
              aria-label="Rows view"
              className={`p-1.5 rounded ${
                viewMode === "rows" ? "bg-[#272933] text-[#f4f4f7]" : "text-[#a6a9b8]"
              }`}
            >
              <Rows size={18} weight="bold" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
              className={`p-1.5 rounded ${
                viewMode === "grid" ? "bg-[#272933] text-[#f4f4f7]" : "text-[#a6a9b8]"
              }`}
            >
              <GridFour size={18} weight="bold" />
            </button>
          </div>
        </div>
      </div>

      {viewMode === "rows" && heroTitle && (
        <div className="pt-14">
          <HeroBillboard title={heroTitle} compact />
        </div>
      )}

      {viewMode === "rows" ? (
        <div className="relative z-20 -mt-10 space-y-8">
          <CarouselRow
            title={
              selectedGenre === "All"
                ? `Popular in ${meta.heading}`
                : `${selectedGenre} ${meta.heading}`
            }
            items={filteredTitles}
          />
          {selectedGenre === "All" &&
            genres.slice(0, 3).map((g) => {
              const subset = baseTitles.filter((t) => t.genres.includes(g));
              return <CarouselRow key={g} title={g} items={subset} />;
            })}
        </div>
      ) : (
        <div className="mx-auto max-w-[1600px] px-4 md:px-10 pt-36">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {filteredTitles.map((t) => (
              <div key={t.id} className="w-full [&>div]:w-full">
                <MediaCard title={t} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
