"use client";

import React, {useCallback, useEffect, useState} from "react";
import Link from "next/link";
import type {DiscoverItem} from "@/app/api/discover/route";
import {useHub} from "@/lib/store";
import {categoryOf, readHistoryForEdit, removeHistory, HISTORY_EVENT} from "@/lib/history";
import {EntertainmentDetails} from '@/components/EntertainmentDetails';
import {savedEntertainmentDetails} from '@/lib/entertainmentDetails';
import {useGlobalPlayer} from "@/components/GlobalPlayerContext";

export default function History() {
  const {activeProfile} = useHub();
  const {playItem} = useGlobalPlayer();
  const [details,setDetails]=useState<DiscoverItem|null>(null);
  const closeDetails=useCallback(()=>setDetails(null),[]);
  const [items, setItems] = useState<DiscoverItem[]>([]);
  const [historyError,setHistoryError]=useState(false);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("All");
  const categories: string[] = Array.from(new Set(items.map(categoryOf))).sort();
  const visible = items.filter(item => (group === "All" || categoryOf(item) === group) && `${item.title} ${item.creator}`.toLowerCase().includes(search.trim().toLowerCase()));

  useEffect(() => {
    const refresh = () => {try{setItems(readHistoryForEdit(activeProfile.id));setHistoryError(false)}catch{setItems([]);setHistoryError(true)}};
    refresh();
    window.addEventListener(HISTORY_EVENT, refresh);
    return () => window.removeEventListener(HISTORY_EVENT, refresh);
  }, [activeProfile.id]);
  useEffect(() => {setSearch(""); setGroup("All"); setDetails(null);}, [activeProfile.id]);
  useEffect(() => {
    if (group !== "All" && !categories.includes(group)) setGroup("All");
  }, [items, group]);

  return <main className="mx-auto max-w-[1600px] min-h-screen px-4 md:px-10 pt-24 pb-16">
    <h1 className="text-3xl font-bold">Recently opened</h1>
    <p className="mt-3 text-sm text-zinc-400">Items opened in Hub for {activeProfile.name} are saved on this device. External playback and exact progress may not be recorded.</p>
    {items.length > 0 && <div role="group" aria-label="History categories" className="mt-5 flex gap-2 overflow-x-auto pb-2">
      {["All", ...categories].map(category => <button key={category} type="button" onClick={() => setGroup(category)} aria-pressed={group === category} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${group === category ? "bg-white text-black" : "bg-zinc-900 text-zinc-200 border border-white/15"}`}>{category}</button>)}
    </div>}
    {items.length > 0 && <details className="mt-3 rounded-lg bg-zinc-900/70 px-3 py-2">
      <summary className="cursor-pointer text-sm font-semibold">Search & filters {search || group !== "All" ? "· Active" : ""} ▾</summary>
      <div className="mt-3 flex gap-2 flex-wrap">
        <input aria-label="Search history" placeholder="Search history" value={search} onChange={event => setSearch(event.target.value)} className="rounded bg-zinc-900 px-3 py-2 text-sm" />
        <select aria-label="History category" value={group} onChange={event => setGroup(event.target.value)} className="rounded bg-zinc-900 px-3 py-2 text-sm">
          <option>All</option>{categories.map(category => <option key={category}>{category}</option>)}
        </select>
        <button type="button" onClick={() => {setSearch(""); setGroup("All");}} className="text-xs underline text-zinc-400">Clear</button>
      </div>
    </details>}
    {items.length > 0 && !visible.length && <p className="mt-6 text-zinc-400">No history matches these filters.</p>}
    {historyError ? <p role="alert" className="mt-8 text-amber-300">History could not be read. Existing history was not changed.</p> : !items.length && <div className="mt-8"><p className="text-zinc-400">No history yet. Items you open in Hub will appear here.</p><Link href="/browse" className="mt-4 inline-block rounded-lg bg-white px-4 py-2 text-sm font-bold text-black">Explore Hub</Link></div>}
    {Array.from(new Set(visible.map(categoryOf))).sort().map(category => <section key={category} className="mt-8">
      <h2 className="text-lg font-bold">{category}</h2>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {visible.filter(item => categoryOf(item) === category).map(item => <div className="rounded border border-white/10 bg-zinc-900 p-3" key={item.id}>
          <button type="button" className="text-left w-full" onClick={() => savedEntertainmentDetails(item) ? setDetails(item) : playItem(item, visible)}>
            {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" className="w-full aspect-video object-cover rounded"/> : <div aria-hidden="true" className="w-full aspect-video rounded bg-zinc-800"/>}
            <p className="mt-2 text-sm font-semibold">{item.title}</p><p className="text-xs text-zinc-400">{item.creator}</p>
          </button>
          {savedEntertainmentDetails(item)&&<button type="button" aria-label={`Details: ${item.title}`} onClick={()=>setDetails(item)} className="mt-3 mr-3 rounded bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">Details</button>}
          <button type="button" aria-label={`Remove ${item.title} from history`} className="text-xs text-zinc-400 mt-3 underline" onClick={() => removeHistory(activeProfile.id, item.id)}>Remove</button>
        </div>)}
      </div>
    </section>)}
    {details&&savedEntertainmentDetails(details)&&<EntertainmentDetails item={savedEntertainmentDetails(details)!} original={details} queue={visible} onClose={closeDetails}/>}
  </main>;
}
