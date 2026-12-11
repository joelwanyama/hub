"use client";

import React, {useCallback, useEffect, useState} from "react";
import type {DiscoverItem} from "@/app/api/discover/route";
import {useHub} from "@/lib/store";
import {categoryOf, historyFor, removeHistoryItems, HISTORY_EVENT} from "@/lib/history";
import {EntertainmentDetails} from '@/components/EntertainmentDetails';
import {savedEntertainmentDetails} from '@/lib/entertainmentDetails';
import {useGlobalPlayer} from "@/components/GlobalPlayerContext";

export default function History() {
  const {activeProfile}=useHub();
  return <HistoryContent key={activeProfile.id}/>;
}

function HistoryContent() {
  const {activeProfile} = useHub();
  const {playItem} = useGlobalPlayer();
  const [details,setDetails]=useState<DiscoverItem|null>(null);
  const closeDetails=useCallback(()=>setDetails(null),[]);
  const [items, setItems] = useState<DiscoverItem[]>([]);
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("All");
  const [editing,setEditing]=useState(false),[selected,setSelected]=useState<string[]>([]),[confirming,setConfirming]=useState(false),[message,setMessage]=useState('');
  const categories: string[] = Array.from(new Set(items.map(categoryOf))).sort();
  const visible = items.filter(item => (group === "All" || categoryOf(item) === group) && `${item.title} ${item.creator}`.toLowerCase().includes(search.trim().toLowerCase()));

  useEffect(() => {
    const refresh = () => setItems(historyFor(activeProfile.id));
    refresh();
    window.addEventListener(HISTORY_EVENT, refresh);window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);
    return () => {window.removeEventListener(HISTORY_EVENT, refresh);window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)};
  }, [activeProfile.id]);
  useEffect(() => {setSearch(""); setGroup("All"); setDetails(null);}, [activeProfile.id]);
  useEffect(() => {
    if (group !== "All" && !categories.includes(group)) setGroup("All");
  }, [items, group]);

  const remove=(ids:string[])=>{try{const count=removeHistoryItems(activeProfile.id,ids);setMessage(count?`Removed ${count} ${count===1?'entry':'entries'} from Hub history.`:'Those entries are no longer in Hub history.');setSelected([]);setEditing(false);setConfirming(false)}catch{setMessage('Could not update history. No changes were made.');setConfirming(false)}};

  return <main className="mx-auto max-w-[1600px] min-h-screen px-4 md:px-10 pt-24 pb-16">
    <h1 className="text-3xl font-bold">Recently opened</h1>
    <p className="mt-3 text-sm text-zinc-400">Items opened in Hub for {activeProfile.name} are saved on this device. External playback and exact progress may not be recorded.</p>
    {items.length>0&&<div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={()=>{setEditing(x=>!x);setSelected([]);setConfirming(false)}} className="rounded bg-white/10 px-4 py-2 text-sm font-semibold">{editing?'Done selecting':'Select entries'}</button></div>}
    {message&&<p role="status" className="mt-4 text-sm text-zinc-300">{message}</p>}
    {editing&&<div className="mt-4 rounded-lg border border-white/10 bg-zinc-900 p-4"><div className="flex flex-wrap items-center gap-3"><span className="text-sm">{selected.length} selected{selected.some(id=>!visible.some(x=>x.id===id))?' (includes hidden entries)':''}</span><button type="button" onClick={()=>setSelected(old=>Array.from(new Set([...old,...visible.map(x=>x.id)])))} disabled={!visible.length} className="rounded bg-white/10 px-3 py-2 text-sm disabled:opacity-40">Select visible</button><button type="button" onClick={()=>setSelected(items.map(x=>x.id))} className="rounded bg-white/10 px-3 py-2 text-sm">Select all history</button><button type="button" onClick={()=>{setSelected([]);setConfirming(false)}} disabled={!selected.length} className="rounded bg-white/10 px-3 py-2 text-sm disabled:opacity-40">Clear selection</button><button type="button" onClick={()=>setConfirming(true)} disabled={!selected.length} className="rounded bg-red-800 px-3 py-2 text-sm font-semibold disabled:opacity-40">Remove selected</button></div>{confirming&&<div className="mt-4 rounded border border-red-400/30 p-3"><p className="text-sm">Remove {selected.length} selected {selected.length===1?'entry':'entries'} from {activeProfile.name}&apos;s history on this device?</p><p className="mt-2 text-xs text-zinc-400">This cannot be undone. For supported Hub videos, removal also attempts to clear saved playback positions. My List and third-party records are not cleared.</p><div className="mt-3 flex gap-3"><button type="button" onClick={()=>remove(selected)} className="rounded bg-red-700 px-3 py-2 text-sm font-semibold">Confirm removal</button><button type="button" onClick={()=>setConfirming(false)} className="rounded bg-white/10 px-3 py-2 text-sm">Cancel</button></div></div>}</div>}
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
    {!items.length && <p className="mt-8 text-zinc-400">No history yet.</p>}
    {Array.from(new Set(visible.map(categoryOf))).sort().map(category => <section key={category} className="mt-8">
      <h2 className="text-lg font-bold">{category}</h2>
      <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {visible.filter(item => categoryOf(item) === category).map(item => <div className="rounded border border-white/10 bg-zinc-900 p-3" key={item.id}>
          <button type="button" className="text-left w-full" onClick={() => playItem(item, visible)}>
            {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" className="w-full aspect-video object-cover rounded"/> : <div aria-hidden="true" className="w-full aspect-video rounded bg-zinc-800"/>}
            <p className="mt-2 text-sm font-semibold">{item.title}</p><p className="text-xs text-zinc-400">{item.creator}</p>
          </button>
          {editing&&<label className="mt-3 flex items-center gap-2 rounded bg-white/10 p-2 text-xs"><input type="checkbox" aria-label={`Select ${item.title}`} checked={selected.includes(item.id)} onChange={e=>{const checked=e.target.checked;setConfirming(false);setSelected(old=>checked?Array.from(new Set([...old,item.id])):old.filter(id=>id!==item.id))}}/>Select</label>}
          {savedEntertainmentDetails(item)&&<button type="button" aria-label={`Details: ${item.title}`} onClick={()=>setDetails(item)} className="mt-3 mr-3 rounded bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">Details</button>}
          <button type="button" aria-label={`Remove ${item.title} from history`} className="text-xs text-zinc-400 mt-3 underline" onClick={() => remove([item.id])}>Remove</button>
        </div>)}
      </div>
    </section>)}
    {details&&savedEntertainmentDetails(details)&&<EntertainmentDetails item={savedEntertainmentDetails(details)!} original={details} queue={visible} onClose={closeDetails}/>}
  </main>;
}
