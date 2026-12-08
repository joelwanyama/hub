"use client";

import React, { createContext, useCallback, useContext, useState } from "react";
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
  const [currentItem, setCurrentItem] = useState<DiscoverItem | null>(null);
  const [queue, setQueue] = useState<DiscoverItem[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);

  const playItem = useCallback((item: DiscoverItem, queueList?: DiscoverItem[]) => {
    setCurrentItem(item);
    if (queueList && queueList.length > 0) {
      setQueue(queueList);
    }
    setIsExpanded(true);
  }, []);

  const playNext = useCallback(() => {
    if (!currentItem || queue.length === 0) return;
    const idx = queue.findIndex((q) => q.id === currentItem.id);
    const next = queue[(idx + 1) % queue.length];
    if (next) setCurrentItem(next);
  }, [currentItem, queue]);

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
