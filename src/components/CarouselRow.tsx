"use client";

import React, { useEffect, useRef, useState } from "react";
import { CaretLeft, CaretRight } from "@phosphor-icons/react";
import { CatalogTitle } from "@/lib/types";
import { MediaCard } from "./MediaCard";

interface CarouselRowProps {
  title: string;
  items: CatalogTitle[];
  variant?: "standard" | "continue" | "top10";
}

export function CarouselRow({ title, items, variant = "standard" }: CarouselRowProps) {
  const railRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);
  const [activePage, setActivePage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const syncScrollMetrics = () => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    setCanPrev(el.scrollLeft > 12);
    setCanNext(el.scrollLeft < maxScroll - 12);

    const pages = Math.max(1, Math.ceil(el.scrollWidth / Math.max(1, el.clientWidth)));
    setTotalPages(pages);
    if (maxScroll > 0) {
      const ratio = el.scrollLeft / maxScroll;
      setActivePage(Math.min(pages - 1, Math.round(ratio * (pages - 1))));
    } else {
      setActivePage(0);
    }
  };

  useEffect(() => {
    syncScrollMetrics();
    window.addEventListener("resize", syncScrollMetrics);
    return () => window.removeEventListener("resize", syncScrollMetrics);
  }, [items.length]);

  const scrollByPage = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    const delta = Math.round(el.clientWidth * 0.85) * direction;
    el.scrollBy({ left: delta, behavior: "smooth" });
  };

  if (items.length === 0) return null;

  return (
    <section aria-label={title} className="relative group/row py-2">
      <div className="mx-auto max-w-[1600px] px-4 md:px-10 mb-2.5 flex items-center justify-between gap-4">
        <h2 className="text-base sm:text-lg lg:text-xl font-bold tracking-tight text-[#f4f4f7]">
          {title}
        </h2>

        {totalPages > 1 && (
          <div className="hidden sm:flex items-center gap-1" aria-hidden="true">
            {Array.from({ length: totalPages }).map((_, idx) => (
              <span
                key={idx}
                className={`h-0.5 transition-all duration-150 ${
                  idx === activePage ? "w-4 bg-[#f4f4f7]" : "w-2.5 bg-[#2a2b36]"
                }`}
              />
            ))}
          </div>
        )}
      </div>

      <div className="relative mx-auto max-w-[1600px]">
        {/* Left Navigation Paddle */}
        {canPrev && (
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            aria-label={`Scroll ${title} left`}
            className="hidden md:flex absolute left-0 top-10 bottom-10 w-11 z-30 items-center justify-center bg-[#0b0b0f]/75 hover:bg-[#0b0b0f]/95 text-[#f4f4f7] opacity-0 group-hover/row:opacity-100 transition-opacity duration-150 rounded-r-md"
          >
            <CaretLeft size={26} weight="bold" />
          </button>
        )}

        {/* Right Navigation Paddle */}
        {canNext && (
          <button
            type="button"
            onClick={() => scrollByPage(1)}
            aria-label={`Scroll ${title} right`}
            className="hidden md:flex absolute right-0 top-10 bottom-10 w-11 z-30 items-center justify-center bg-[#0b0b0f]/75 hover:bg-[#0b0b0f]/95 text-[#f4f4f7] opacity-0 group-hover/row:opacity-100 transition-opacity duration-150 rounded-l-md"
          >
            <CaretRight size={26} weight="bold" />
          </button>
        )}

        {/* Horizontal Track with generous vertical bleed for hover-expanded previews */}
        <div
          ref={railRef}
          onScroll={syncScrollMetrics}
          className="no-scrollbar flex items-stretch gap-2.5 sm:gap-3.5 overflow-x-auto px-4 md:px-10 py-10 -my-10 scroll-smooth"
        >
          {items.map((item, idx) => (
            <MediaCard
              key={item.id}
              title={item}
              variant={variant}
              edge={idx === 0 ? "left" : idx === items.length - 1 ? "right" : "center"}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
