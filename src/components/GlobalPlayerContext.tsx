"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useHub } from "@/lib/store";
import { recordHistory } from "@/lib/history";
import { CamelLink } from "@/components/CamelLink";
import { useDialogBack } from "@/lib/useDialogBack";
import type { DiscoverItem } from "@/app/api/discover/route";

interface GlobalPlayerContextValue {
  currentItem: DiscoverItem | null;
  playRequest: number;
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
  const [matchDetails, setMatchDetails] = useState<DiscoverItem | null>(null);
  useDialogBack(!!matchDetails, () => setMatchDetails(null));
  const matchCloseRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!matchDetails) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    matchCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setMatchDetails(null); };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); previous?.focus(); };
  }, [matchDetails]);
  const [playRequest,setPlayRequest]=useState(0);
  const [currentItem, setCurrentItem] = useState<DiscoverItem | null>(null);
  const [queue, setQueue] = useState<DiscoverItem[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  const expandedRef=useRef(false);
  const openRef=useRef(false);
  const markOpen=useCallback(()=>{
    if(!expandedRef.current && !history.state?.hubPlayerOverlay){history.pushState({...history.state,hubPlayerOverlay:true},'',location.href)}
    expandedRef.current=true;openRef.current=true;setIsExpanded(true);
  },[]);
  const minimize=useCallback(()=>{
    if(!expandedRef.current)return;
    expandedRef.current=false;setIsExpanded(false);
    if(history.state?.hubPlayerOverlay)history.back();
  },[]);
  useEffect(()=>{const onPop=()=>{if(!history.state?.hubPlayerOverlay){expandedRef.current=false;setIsExpanded(false)}else if(openRef.current){expandedRef.current=true;setIsExpanded(true)}};window.addEventListener('popstate',onPop);return()=>window.removeEventListener('popstate',onPop)},[]);

  const playItem = useCallback((item: DiscoverItem, queueList?: DiscoverItem[]) => {
    recordHistory(activeProfile.id, item);
    if (item.id.startsWith("sports-")) { setMatchDetails(item); return; }
    setCurrentItem(item);
    setPlayRequest(n=>n+1);
    const playableQueue = (queueList?.length ? queueList : [item]).filter(entry => !entry.id.startsWith("sports-"));
    setQueue(playableQueue.some(entry => entry.id === item.id) ? playableQueue : [item]);
    markOpen();
  }, [activeProfile.id,markOpen]);

  const playNext = useCallback(() => {
    if (!currentItem || queue.length === 0) return;
    const idx = queue.findIndex((q) => q.id === currentItem.id);
    const next = queue[(idx + 1) % queue.length];
    if (next) { recordHistory(activeProfile.id, next); setCurrentItem(next); }
  }, [currentItem, queue, activeProfile.id]);

  useEffect(() => { if(openRef.current&&history.state?.hubPlayerOverlay)history.back(); openRef.current=false;expandedRef.current=false;setCurrentItem(null);setIsExpanded(false);setQueue([]);setMatchDetails(null); }, [activeProfile.id]);

  const closePlayer = useCallback(() => {
    if(expandedRef.current&&history.state?.hubPlayerOverlay)history.back();
    expandedRef.current=false;openRef.current=false;setCurrentItem(null);setQueue([]);
    setIsExpanded(false);
  }, []);

  return (
    <GlobalPlayerContext.Provider
      value={{
        currentItem,
        playRequest,
        queue,
        isExpanded,
        playItem,
        playNext,
        setExpanded: (expanded:boolean) => expanded?markOpen():minimize(),
        closePlayer,
      }}
    >
      {children}
      {matchDetails && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4" onClick={() => setMatchDetails(null)}><div role="dialog" aria-modal="true" aria-label="Match details" className="w-full max-w-lg rounded-xl border border-white/15 bg-zinc-950 p-6" onClick={event => event.stopPropagation()}><div className="flex justify-between gap-4"><div><p className="text-xs text-red-400">{matchDetails.creator}</p><h2 className="mt-2 text-xl font-bold">{matchDetails.title}</h2></div><button ref={matchCloseRef} type="button" aria-label="Close match details" className="self-start text-xl" onClick={() => setMatchDetails(null)}>✕</button></div><p className="mt-4 text-sm text-zinc-400">Open this match on Camel? Video availability varies.</p><div className="mt-5 flex flex-wrap gap-2"><CamelLink url={matchDetails.watchUrl} className="rounded bg-red-700 px-4 py-2 text-sm font-bold">Open Camel ↗</CamelLink><button type="button" onClick={() => setMatchDetails(null)} className="rounded bg-white/10 px-4 py-2 text-sm font-bold">Cancel</button></div></div></div>}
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
