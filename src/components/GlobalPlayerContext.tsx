"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useHub } from "@/lib/store";
import { recordHistory } from "@/lib/history";
import type { DiscoverItem } from "@/app/api/discover/route";

interface GlobalPlayerContextValue {
  currentItem: DiscoverItem | null;
  playRequest: number;
  queue: DiscoverItem[];
  isExpanded: boolean;
  playItem: (item: DiscoverItem, queueList?: DiscoverItem[]) => void;
  playNext: () => void;
  playNextYouTube: () => void;
  hasNextYouTube: boolean;
  setExpanded: (expanded: boolean) => void;
  closePlayer: () => void;
}

const GlobalPlayerContext = createContext<GlobalPlayerContextValue | null>(null);

export function GlobalPlayerProvider({ children }: { children: React.ReactNode }) {
  const { activeProfile } = useHub();
  const [playRequest,setPlayRequest]=useState(0);
  const [currentItem, setCurrentItem] = useState<DiscoverItem | null>(null);
  const [queue, setQueue] = useState<DiscoverItem[]>([]);
  const [isExpanded, setIsExpanded] = useState(false);
  useEffect(()=>{const native=(window as Window & {HubNative?:{postMessage:(s:string)=>void}}).HubNative;try{native?.postMessage(JSON.stringify({id:crypto.randomUUID(),op:'player',active:!!currentItem}))}catch{}},[currentItem]);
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
    if (item.id.startsWith("sports-")) { window.location.href = "/matches"; return; }
    setCurrentItem(item);
    setPlayRequest(n=>n+1);
    setQueue(queueList?.length ? queueList : [item]);
    markOpen();
  }, [activeProfile.id,markOpen]);

  const playNext = useCallback(() => {
    if (!currentItem || queue.length === 0) return;
    const idx = queue.findIndex((q) => q.id === currentItem.id);
    const next = queue[(idx + 1) % queue.length];
    if (next) { recordHistory(activeProfile.id, next); setCurrentItem(next); }
  }, [currentItem, queue, activeProfile.id]);

  const nextYouTube=currentItem?.kind==='video' ? queue.slice(queue.findIndex(q=>q.id===currentItem.id)+1).find(q=>q.kind==='video'&&/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i.test(q.embedUrl)) : undefined;
  const playNextYouTube=useCallback(()=>{if(!nextYouTube)return;recordHistory(activeProfile.id,nextYouTube);setCurrentItem(nextYouTube);setPlayRequest(n=>n+1)},[nextYouTube,activeProfile.id]);

  useEffect(() => { if(openRef.current&&history.state?.hubPlayerOverlay)history.back(); openRef.current=false;expandedRef.current=false;setCurrentItem(null);setIsExpanded(false);setQueue([]); }, [activeProfile.id]);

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
        playNextYouTube,
        hasNextYouTube:!!nextYouTube,
        setExpanded: (expanded:boolean) => expanded?markOpen():minimize(),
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
