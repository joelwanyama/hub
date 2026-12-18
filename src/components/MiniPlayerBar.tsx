"use client";

import React, {useState,useEffect} from "react";
import Link from "next/link";
import { useGlobalPlayer } from "./GlobalPlayerContext";
import { usePathname } from "next/navigation";
import { useHub } from "@/lib/store";
import { DiscoverPlayerModal } from "./DiscoverPlayerModal";

export function MiniPlayerBar() {
  const [showUpNext,setShowUpNext]=useState(false);
  const [media,setMedia]=useState({supported:false,paused:true});
  const pathname=usePathname();
  const {activeProfile}=useHub();
  const showQuickNav=!activeProfile.isKids&&!pathname.startsWith("/watch")&&!pathname.startsWith("/profiles");
  const { currentItem, playRequest, queue, isExpanded, setExpanded, playNext, playItem, closePlayer } =
    useGlobalPlayer();

  useEffect(()=>setShowUpNext(false),[currentItem?.id]);
  useEffect(()=>{const onState=(e:Event)=>setMedia((e as CustomEvent).detail);window.addEventListener('hub:media-state',onState);window.dispatchEvent(new Event('hub:media-query'));return()=>window.removeEventListener('hub:media-state',onState)},[currentItem?.id,isExpanded]);
  if (!currentItem) return null;
  const related=queue.filter(i=>i.id!==currentItem.id).slice(0,12);
  let watchLink: string | null = null;
  try {
    const url = new URL(currentItem.watchUrl);
    if (url.hostname === "www.youtube.com" || url.hostname === "youtube.com") {
      const list = url.searchParams.get("list");
      const video = url.searchParams.get("v");
      if (currentItem.kind === "playlist" && list && /^[\w-]+$/.test(list)) watchLink = `/watch?list=${encodeURIComponent(list)}&title=${encodeURIComponent(currentItem.title)}`;
      else if (video && /^[\w-]{11}$/.test(video)) watchLink = `/watch?v=${encodeURIComponent(video)}&title=${encodeURIComponent(currentItem.title)}`;
    }
  } catch {}

  return (
    <>
      <DiscoverPlayerModal
        key={`${currentItem.id}-${playRequest}`}
        item={currentItem}
        expanded={isExpanded}
        onClose={closePlayer}
        onMinimize={() => setExpanded(false)}
      />

      {!isExpanded && (
        <div className={`fixed ${showQuickNav ? "bottom-[calc(3.5rem+env(safe-area-inset-bottom))] md:bottom-0" : "bottom-0"} inset-x-0 z-[60] border-t border-white/15 bg-[#121216]/95 px-4 py-2.5 backdrop-blur-md shadow-2xl`}>
          {showUpNext && <div className="mx-auto mb-2 max-w-7xl"><div className="flex items-center justify-between text-xs text-zinc-300"><span>More from this selection</span><button onClick={()=>setShowUpNext(false)}>Close</button></div>{related.length?<div className="mt-2 flex gap-2 overflow-x-auto pb-1">{related.map(item=><button key={item.id} onClick={()=>playItem(item,queue)} className="w-32 shrink-0 text-left rounded bg-zinc-800 p-2"><span className="block truncate text-xs font-semibold">{item.title}</span><span className="block truncate text-[10px] text-zinc-400">{item.creator}</span></button>)}</div>:<p className="mt-2 text-xs text-zinc-400">No other items in this selection. Browse a shelf to find more.</p>}</div>}
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="flex items-center gap-3 min-w-0 text-left"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {currentItem.thumbnailUrl ? <img
                src={currentItem.thumbnailUrl}
                alt={currentItem.title}
                className="h-10 w-16 shrink-0 rounded object-cover border border-white/10"
              /> : <div className="h-10 w-16 shrink-0 rounded bg-zinc-800"/>}
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white">
                  {currentItem.title}
                </p>
                <p className="truncate text-[11px] text-zinc-400">
                  {currentItem.creator} · {currentItem.format.toUpperCase()}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              {watchLink && <Link href={watchLink} className="hidden sm:inline-block rounded-md border border-white/15 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-200 hover:bg-white/10">Open watch page</Link>}
              {media.supported && <button type="button" aria-label={media.paused?'Play':'Pause'} onClick={()=>window.dispatchEvent(new Event('hub:media-toggle'))} className="rounded-full bg-white px-3 py-2 text-xs font-bold text-black">{media.paused?'▶':'Ⅱ'}</button>}
              <button type="button" onClick={()=>setShowUpNext(v=>!v)} aria-expanded={showUpNext} className="rounded-md bg-white/10 px-2 py-1.5 text-xs font-semibold">Up next</button>
              <button
                type="button"
                disabled={queue.length<2}
                onClick={playNext}
                className="hidden sm:block rounded-md bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-40"
              >
                Next ⏭
              </button>
              <button
                type="button"
                onClick={() => setExpanded(true)}
                className="rounded-md bg-[#e50914] px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700"
              >
                Expand
              </button>
              <button
                type="button"
                onClick={closePlayer}
                aria-label="Close mini player"
                className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
