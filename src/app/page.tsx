"use client";

import React, { useMemo } from "react";
import { useHub } from "@/lib/store";
import { HeroBillboard } from "@/components/HeroBillboard";
import { CarouselRow } from "@/components/CarouselRow";
import { VibeMatcher } from "@/components/VibeMatcher";
import { BannerAdSlot } from "@/components/BannerAdSlot";

export default function HomePage() {
  const { accessibleCatalog, activeProfile, activeState } = useHub();

  const featuredHero = useMemo(
    () =>
      accessibleCatalog.find((t) => t.isFeaturedHero) ?? accessibleCatalog[0],
    [accessibleCatalog]
  );

  const continueItems = useMemo(() => {
    const entries = Object.values(activeState.continueWatching).sort(
      (a, b) => b.updatedAt - a.updatedAt
    );
    return entries
      .map((entry) => accessibleCatalog.find((t) => t.id === entry.titleId))
      .filter((t): t is NonNullable<typeof t> => Boolean(t));
  }, [activeState.continueWatching, accessibleCatalog]);

  const myListItems = useMemo(
    () =>
      activeState.myList
        .map((id) => accessibleCatalog.find((t) => t.id === id))
        .filter((t): t is NonNullable<typeof t> => Boolean(t)),
    [activeState.myList, accessibleCatalog]
  );

  const top10Items = useMemo(
    () =>
      accessibleCatalog
        .filter((t) => typeof t.top10Rank === "number")
        .sort((a, b) => (a.top10Rank ?? 99) - (b.top10Rank ?? 99)),
    [accessibleCatalog]
  );

  const trendingItems = useMemo(
    () => [...accessibleCatalog].sort((a, b) => b.matchScore - a.matchScore),
    [accessibleCatalog]
  );

  const thrillerAndSciFi = useMemo(
    () =>
      accessibleCatalog.filter((t) =>
        t.genres.some((g) => ["Thriller", "Sci-Fi", "Mystery", "Crime"].includes(g))
      ),
    [accessibleCatalog]
  );

  const docsAndNature = useMemo(
    () =>
      accessibleCatalog.filter((t) =>
        t.genres.some((g) => ["Documentary", "Nature", "Science"].includes(g))
      ),
    [accessibleCatalog]
  );

  const familyAndAnimation = useMemo(
    () =>
      accessibleCatalog.filter((t) =>
        t.genres.some((g) => ["Kids & Family", "Animation"].includes(g))
      ),
    [accessibleCatalog]
  );

  return (
    <div className="pb-12">
      {featuredHero && <HeroBillboard title={featuredHero} />}

      <VibeMatcher />

      <BannerAdSlot slotId="hub-home-leaderboard" variant="leaderboard" />

      {/* Carousel Stack overlapping cleanly into bottom Hero gradient */}
      <div className="relative z-20 space-y-8 md:space-y-10">
        {continueItems.length > 0 && (
          <CarouselRow
            title={`Continue Watching for ${activeProfile.name}`}
            items={continueItems}
            variant="continue"
          />
        )}

        <CarouselRow title="Trending Now" items={trendingItems} />

        {top10Items.length > 0 && (
          <CarouselRow title="Top 10 on Hub Today" items={top10Items} variant="top10" />
        )}

        {myListItems.length > 0 && (
          <CarouselRow title="My List" items={myListItems} />
        )}

        <CarouselRow
          title="Atmospheric Thrillers & Sci-Fi"
          items={thrillerAndSciFi}
        />

        <CarouselRow
          title="Acclaimed Documentaries & Expeditions"
          items={docsAndNature}
        />

        <CarouselRow
          title="Family & Animation Worlds"
          items={familyAndAnimation}
        />
      </div>
    </div>
  );
}
