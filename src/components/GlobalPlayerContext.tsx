"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useHub } from "@/lib/store";
import { recordHistory } from "@/lib/history";
import type { DiscoverItem } from "@/app/api/discover/route";

interface GlobalPlayerContextValue {
  currentItem: DiscoverItem | null;
  queue: DiscoverItem[];
  isExpanded: boolean;
  playItem: (item: DiscoverItem, queueList?: DiscoverItem[]) => void;
  playNext: () => void;
  setExpanded: (expanded: boolean) => void;
  closePlayer: () => void;
}

const GlobalPlayerContext = createContext<GlobalPlayerContextValue | null>(null);

export function GlobalPlayerProvider({ children }: { children: React.ReactNode }) {
  const { activeProfile } = useHub();
  const [currentItem, setCurrentItem] = useState<DiscoverItem | null>(null);
  const [queue, setQueue] = useState<DiscoverItem[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);

  const playItem = useCallback((item: DiscoverItem, queueList?: DiscoverItem[]) => {
    recordHistory(activeProfile.id, item);
    if (item.id.startsWith("sports-")) { window.location.href = "/matches"; return; }
    setCurrentItem(item);
    if (queueList && queueList.length > 0) {
      setQueue(queueList);
    }
    setIsExpanded(true);
  }, [activeProfile.id]);

  const playNext = useCallback(() => {
    if (!currentItem || queue.length === 0) return;
    const idx = queue.findIndex((q) => q.id === currentItem.id);
    const next = queue[(idx + 1) % queue.length];
    if (next) { recordHistory(activeProfile.id, next); setCurrentItem(next); }
  }, [currentItem, queue, activeProfile.id]);

  useEffect(() => { setCurrentItem(null); setIsExpanded(false); setQueue([]); }, [activeProfile.id]);

  const closePlayer = useCallback(() => {
    setCurrentItem(null);
    setIsExpanded(false);
  }, []);

  return (
    <GlobalPlayerContext.Provider
      value={{
        currentItem,
        queue,
        isExpanded,
        playItem,
        playNext,
        setExpanded: setIsExpanded,
        closePlayer,
      }}
    >
      {children}
    </GlobalPlayerContext.Provider>
  );
}

export function useGlobalPlayer() {
  const ctx = useContext(GlobalPlayerContext);
  if (!ctx) {
    throw new Error("useGlobalPlayer must be used inside GlobalPlayerProvider");
  }
  return ctx;
}
