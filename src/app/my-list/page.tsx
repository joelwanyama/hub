"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { DiscoverItem } from "@/app/api/discover/route";
import { MY_LIST_CHANGED_EVENT, getSavedList, toggleSavedList } from "@/lib/myList";
import { useHub } from "@/lib/store";
import { categoryOf } from "@/lib/history";
import {EntertainmentDetails} from '@/components/EntertainmentDetails';
import {savedEntertainmentDetails} from '@/lib/entertainmentDetails';
import { useGlobalPlayer } from "@/components/GlobalPlayerContext";

export default function MyListPage() {
  const { playItem } = useGlobalPlayer();
  const {activeProfile}=useHub();
  const [details,setDetails]=useState<DiscoverItem|null>(null);
  const closeDetails=useCallback(()=>setDetails(null),[]);
  const [items, setItems] = useState<DiscoverItem[]>([]);
  const [search,setSearch]=useState("");const [group,setGroup]=useState("All");
  const categories: string[] = Array.from(new Set(items.map(categoryOf))).sort();
  const visible=items.filter(i=>(group==='All'||categoryOf(i)===group)&&`${i.title} ${i.creator}`.toLowerCase().includes(search.trim().toLowerCase()));

  useEffect(() => {
    const refresh = () => setItems(getSavedList(activeProfile.id));
    refresh();
    window.addEventListener(MY_LIST_CHANGED_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener(MY_LIST_CHANGED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [activeProfile.id]);

  useEffect(() => { setSearch(""); setGroup("All"); setDetails(null); }, [activeProfile.id]);
  useEffect(() => {
    if (group !== "All" && !categories.includes(group)) setGroup("All");
  }, [items, group]);

  const handleRemove = (item: DiscoverItem) => {
    toggleSavedList(item,activeProfile.id);
    setItems(getSavedList(activeProfile.id));
  };

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <h1 className="text-2xl md:text-3xl font-extrabold text-white mb-2">My List</h1>
      <p className="text-sm text-zinc-400 mb-8">
        Your saved music, DJ mixes, podcasts, playlists, films, series, anime, sports and live TV.
      </p>

      {items.length > 0 && <div role="group" aria-label="Saved content categories" className="mb-4 flex gap-2 overflow-x-auto pb-2">
        {["All", ...categories].map(category => <button key={category} type="button" onClick={() => setGroup(category)} aria-pressed={group === category} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${group === category ? "bg-white text-black" : "bg-zinc-900 text-zinc-200 border border-white/15"}`}>{category}</button>)}
      </div>}
      {items.length>0 && <details className="mb-6 rounded-lg bg-zinc-900/70 px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Search & filters {search||group!=="All"?"· Active":""} ▾</summary><div className="mt-3 flex flex-wrap gap-2"><label className="sr-only" htmlFor="list-search">Search My List</label><input id="list-search" placeholder="Search My List" value={search} onChange={e=>setSearch(e.target.value)} className="rounded bg-zinc-900 px-3 py-2 text-sm"/><label className="sr-only" htmlFor="list-category">Category</label><select id="list-category" value={group} onChange={e=>setGroup(e.target.value)} className="rounded bg-zinc-900 px-3 py-2 text-sm"><option>All</option>{categories.map(g=><option key={g}>{g}</option>)}</select><button onClick={()=>{setSearch("");setGroup("All")}} className="text-xs underline text-zinc-400">Clear</button></div></details>}
      {items.length>0&&!visible.length&&<p className="mb-6 text-sm text-zinc-400">No saved items match these filters.</p>}
      {items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#14141a] p-10 text-center">
          <p className="text-sm text-zinc-400">
            Your list is empty. Open any item and click &ldquo;+ My List&rdquo; to save it here.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block rounded-md bg-[#e50914] px-5 py-2 text-xs font-bold text-white"
          >
            Discover Content
          </Link>
        </div>
      ) : (
        <div className="space-y-9">{Array.from(new Set(visible.map(categoryOf))).sort().map(group => <section key={group}><h2 className="text-lg font-bold text-white mb-3">{group}</h2><div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {visible.filter(item => categoryOf(item) === group).map((item) => (
            <div
              key={item.id}
              className="group rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a]"
            >
              <button
                type="button"
                onClick={() => {
                  playItem(item, visible);
                }}
                className="w-full text-left"
              >
                <div className="relative aspect-video w-full bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {item.id.startsWith("sports-") ? <div className="flex h-full items-center justify-center text-5xl" aria-hidden="true">⚽</div> : item.thumbnailUrl ? <img
                    src={item.thumbnailUrl}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition group-hover:scale-105"
                  /> : <div aria-hidden="true" className="h-full w-full bg-zinc-800" />}
                  <span className="absolute top-2 left-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                    {item.format}
                  </span>
                </div>
                <div className="p-2.5">
                  <p className="line-clamp-2 text-xs font-bold text-white">{item.title}</p>
                  <p className="truncate text-[11px] text-zinc-400 mt-0.5">{item.creator}</p>
                </div>
              </button>
              <div className="px-2.5 pb-2.5">
                {savedEntertainmentDetails(item)&&<button type="button" aria-label={`Details: ${item.title}`} onClick={()=>setDetails(item)} className="mb-2 w-full rounded bg-white/10 py-2 text-xs font-semibold text-white">Details</button>}
                <button
                  type="button"
                  onClick={() => handleRemove(item)}
                  className="w-full rounded bg-white/5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-white/15"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div></section>)}</div>
      )}
      {details&&savedEntertainmentDetails(details)&&<EntertainmentDetails item={savedEntertainmentDetails(details)!} original={details} queue={visible} onClose={closeDetails}/>}
    </div>
  );
}
