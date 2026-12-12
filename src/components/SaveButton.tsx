"use client";

import React, { useEffect, useState } from "react";
import type { DiscoverItem } from "@/app/api/discover/route";
import { useHub } from "@/lib/store";
import {
  MY_LIST_CHANGED_EVENT,
  isInSavedList,
  toggleSavedList,
} from "@/lib/myList";

interface SaveButtonProps {
  item: DiscoverItem;
  variant?: "icon" | "pill";
  className?: string;
}

/**
 * "+ My List" button that works for anything playable on Hub:
 * music, DJ mixes, podcasts, YouTube playlists, films, series, and anime.
 * Stays in sync across every card, the player modal, and /my-list.
 */
export function SaveButton({ item, variant = "icon", className = "" }: SaveButtonProps) {
  const {activeProfile}=useHub();
  const [saved, setSaved] = useState(false);
  const [error,setError]=useState(false);

  useEffect(() => {
    setError(false);
    setSaved(isInSavedList(item.id,activeProfile.id));
    const sync = () => setSaved(isInSavedList(item.id,activeProfile.id));
    window.addEventListener(MY_LIST_CHANGED_EVENT, sync);
    window.addEventListener("focus", sync);
    return () => {
      window.removeEventListener(MY_LIST_CHANGED_EVENT, sync);
      window.removeEventListener("focus", sync);
    };
  }, [item.id,activeProfile.id]);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    try{setSaved(toggleSavedList(item,activeProfile.id));setError(false)}catch{setError(true)}
  };

  if (variant === "pill") {
    return (
      <> <button
        type="button"
        onClick={handleClick}
        aria-pressed={saved}
        aria-label={saved ? `Remove ${item.title} from My List` : `Add ${item.title} to My List`}
        className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition ${
          saved
            ? "border-white bg-white text-black"
            : "border-white/15 bg-white/5 text-white hover:bg-white/15"
        } ${className}`}
      >
        {saved ? "✓ In My List" : "+ My List"}
      </button>{error&&<span role="alert" className="ml-2 text-xs text-amber-300">My List could not be updated. No changes were made.</span>}</>
    );
  }

  return (
    <> <button
      type="button"
      onClick={handleClick}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${item.title} from My List` : `Add ${item.title} to My List`}
      title={saved ? "Remove from My List" : "Add to My List"}
      className={`flex h-8 w-8 items-center justify-center rounded-full border text-sm font-bold shadow-lg backdrop-blur-sm transition ${
        saved
          ? "border-white bg-white text-black"
          : "border-white/40 bg-black/70 text-white hover:bg-black/90"
      } ${className}`}
    >
      {saved ? "✓" : "+"}
    </button>{error&&<span role="alert" className="ml-2 text-xs text-amber-300">My List could not be updated. No changes were made.</span>}</>
  );
}
