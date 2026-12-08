import React from "react";
import Link from "next/link";
import { CATEGORIES } from "@/lib/categories";

export default function BrowseIndexPage() {
  const list = Object.values(CATEGORIES);

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <h1 className="text-2xl md:text-3xl font-extrabold text-white mb-2">
        Browse Categories
      </h1>
      <p className="text-sm text-zinc-400 mb-8">
        Explore music, DJ mixes, podcasts, films, and series.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {list.map((cat) => (
          <Link
            key={cat.slug}
            href={`/browse/${cat.slug}`}
            className="group rounded-xl border border-[#2a2b36] bg-[#14141a] p-6 transition hover:border-[#686c82] hover:bg-[#1a1a22]"
          >
            <h2 className="text-lg font-bold text-white group-hover:text-red-400">
              {cat.title}
            </h2>
            <p className="mt-1.5 text-xs text-zinc-400 leading-relaxed">
              {cat.description}
            </p>
            <span className="mt-4 inline-block text-xs font-semibold text-zinc-300 group-hover:text-white">
              Explore →
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
