"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { DiscoverItem } from "@/app/api/discover/route";
import { MY_LIST_CHANGED_EVENT, getSavedList, readSavedListForEdit, removeSavedItems, restoreSavedItems, type RemovedSavedItem } from "@/lib/myList";
import {canPlan,readWatchPlan,setWatchPlan,WATCH_PLAN_EVENT,type PlanMap,type PlanFilter,type PlanStatus} from '@/lib/watchPlan';
import {readListContext,saveListContext} from '@/lib/listReturn';
import {CUSTOM_LISTS_EVENT,getCustomLists,addToCustomList,type CustomList} from '@/lib/customLists';
import { useHub } from "@/lib/store";
import { categoryOf } from "@/lib/history";
import {EntertainmentDetails} from '@/components/EntertainmentDetails';
import {savedEntertainmentDetails} from '@/lib/entertainmentDetails';
import { useGlobalPlayer } from "@/components/GlobalPlayerContext";

export default function MyListPage() {
  const {activeProfile}=useHub();
  return <MyListContent key={activeProfile.id}/>;
}

function MyListContent() {
  const { playItem } = useGlobalPlayer();
  const {activeProfile}=useHub();
  const [restored]=useState(()=>readListContext(activeProfile.id));
  const [details,setDetails]=useState<DiscoverItem|null>(null);
  const closeDetails=useCallback(()=>setDetails(null),[]);
  const [items, setItems] = useState<DiscoverItem[]>([]);
  const [ready,setReady]=useState(false);
  const [limit,setLimit]=useState(()=>restored?.limit||48);
  const [search,setSearch]=useState(()=>restored?.search||"");const [group,setGroup]=useState(()=>restored?.group||"All");
  const [planFilter,setPlanFilter]=useState<PlanFilter>(()=>restored?.planFilter||'all'),[plan,setPlan]=useState<PlanMap|null>(null),[planReady,setPlanReady]=useState(false),[planNotice,setPlanNotice]=useState(''),[bulkPlan,setBulkPlan]=useState<PlanStatus|'clear'>('want');
  const [sort,setSort]=useState<'saved'|'title'>(()=>restored?.sort||'saved');
  const [editing,setEditing]=useState(false),[selected,setSelected]=useState<string[]>([]),[confirming,setConfirming]=useState(false);
  const [collections,setCollections]=useState<CustomList[]>([]),[collectionError,setCollectionError]=useState(false),[targetCollection,setTargetCollection]=useState(''),[collectionNotice,setCollectionNotice]=useState('');
  const [undo,setUndo]=useState<RemovedSavedItem[]>([]),[notice,setNotice]=useState('');
  const primaryCategories=['Films','Series','Anime','Live TV','Matches'];
  const categories: string[] = [...primaryCategories,...Array.from(new Set([...items.map(categoryOf),...(group==='All'?[]:[group])])).filter(x=>!primaryCategories.includes(x)).sort()];
  const filtered=items.filter(i=>(group==='All'||categoryOf(i)===group)&&`${i.title} ${i.creator}`.toLowerCase().includes(search.trim().toLowerCase())&&(!plan||planFilter==='all'||(canPlan(i.id)&&(planFilter==='unset'?!plan[i.id]:plan[i.id]===planFilter))));
  const matching=[...filtered].sort((a,b)=>categoryOf(a).localeCompare(categoryOf(b))||(sort==='title'?a.title.localeCompare(b.title):0));
  const visible=matching.slice(0,limit);
  const categoryTotal=group==='All'?items.length:items.filter(i=>categoryOf(i)===group).length;

  useEffect(() => {
    const refresh = () => {setItems(getSavedList(activeProfile.id));setReady(true)};
    refresh();
    window.addEventListener(MY_LIST_CHANGED_EVENT, refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(MY_LIST_CHANGED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [activeProfile.id]);

  useEffect(()=>{const refresh=()=>{try{setPlan(readWatchPlan(activeProfile.id))}catch{setPlan(null)}setPlanReady(true)};refresh();window.addEventListener(WATCH_PLAN_EVENT,refresh);window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);return()=>{window.removeEventListener(WATCH_PLAN_EVENT,refresh);window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}},[activeProfile.id]);
  const applyPlan=(ids:string[],value:PlanStatus|'clear')=>{try{const result=setWatchPlan(activeProfile.id,ids,value);setPlanNotice(`Updated ${result.changed} ${result.changed===1?'label':'labels'}.${result.skipped?` ${result.skipped} unsupported or no-longer-saved ${result.skipped===1?'item was':'items were'} skipped.`:''}`)}catch(e){setPlanNotice(e instanceof Error?e.message:'Could not update watch plan. No changes were made.')}};
  useEffect(()=>{const refresh=()=>{try{setCollections(getCustomLists(activeProfile.id));setCollectionError(false)}catch{setCollections([]);setCollectionError(true)}};refresh();window.addEventListener(CUSTOM_LISTS_EVENT,refresh);window.addEventListener('storage',refresh);window.addEventListener('focus',refresh);return()=>{window.removeEventListener(CUSTOM_LISTS_EVENT,refresh);window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}},[activeProfile.id]);
  const addSelected=()=>{try{const latest=new Set(readSavedListForEdit(activeProfile.id).map(x=>x.id));const stillSaved=selected.filter(id=>latest.has(id));if(!stillSaved.length)throw Error('The selected items are no longer in My List.');const result=addToCustomList(activeProfile.id,targetCollection,stillSaved);setCollectionNotice(`Added ${result.added} ${result.added===1?'item':'items'} to the collection. ${result.existing} already present.${stillSaved.length<selected.length?' Some selected items were no longer saved.':''}`)}catch(e){setCollectionNotice(e instanceof Error?e.message:'Could not update collection. No changes were made.')}};
  // Profile-keyed component: restore browsing, never bulk selection, confirmation or undo.
  const contextRef=useRef({profile:activeProfile.id,group,search,planFilter,sort,limit,scrollY:restored?.scrollY||0});
  const scrollRef=useRef(restored?.scrollY||0);
  contextRef.current={profile:activeProfile.id,group,search,planFilter,sort,limit,scrollY:scrollRef.current};
  useEffect(()=>{
    let leaving=false,leaveTimer=0;
    const record=()=>{if(!leaving&&location.pathname==='/my-list')scrollRef.current=window.scrollY};
    const capture=(event:MouseEvent)=>{const a=event.target instanceof Element?event.target.closest('a[href]'):null;if(!(a instanceof HTMLAnchorElement)||a.target==='_blank'||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;try{const u=new URL(a.href);if(u.origin===location.origin&&(u.pathname!==location.pathname||u.search!==location.search)){scrollRef.current=window.scrollY;leaving=true;clearTimeout(leaveTimer);leaveTimer=window.setTimeout(()=>{if(location.pathname==='/my-list'){leaving=false;record()}},2000)}}catch{}};
    window.addEventListener('scroll',record,{passive:true});document.addEventListener('click',capture,true);
    let stop=()=>{};if(restored){let active=true,frame=0,timer=0;let observer:ResizeObserver|null=null;const cancel=()=>{active=false;cancelAnimationFrame(frame);clearTimeout(timer);observer?.disconnect();window.removeEventListener('wheel',cancel);window.removeEventListener('touchstart',cancel);window.removeEventListener('keydown',cancel)};const attempt=(force=false)=>{if(!active)return;const max=Math.max(document.body.scrollHeight,document.documentElement.scrollHeight)-innerHeight;if(force||max>=restored.scrollY){window.scrollTo({top:restored.scrollY,behavior:'instant'});scrollRef.current=window.scrollY;cancel()}};if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(()=>attempt());observer.observe(document.body)}window.addEventListener('wheel',cancel,{passive:true});window.addEventListener('touchstart',cancel,{passive:true});window.addEventListener('keydown',cancel);frame=requestAnimationFrame(()=>attempt());timer=window.setTimeout(()=>attempt(true),4000);stop=cancel}
    return()=>{stop();clearTimeout(leaveTimer);window.removeEventListener('scroll',record);document.removeEventListener('click',capture,true);saveListContext({...contextRef.current,scrollY:scrollRef.current})};
  },[activeProfile.id,restored]);

  const remove = (ids:string[]) => {
    try {
      const removed=removeSavedItems(activeProfile.id,ids);
      setUndo(removed);setNotice(removed.length?`Removed ${removed.length} saved ${removed.length===1?'item':'items'}.`:'Those items are no longer in My List.');
      setSelected([]);setConfirming(false);setEditing(false);
    } catch {setNotice('Could not update My List. No changes were made.');setConfirming(false)}
  };
  const undoRemove=()=>{
    try{const result=restoreSavedItems(activeProfile.id,undo);setUndo([]);setNotice(`Restored ${result.restored} ${result.restored===1?'item':'items'}.${result.alreadySaved?` ${result.alreadySaved} already saved and left unchanged.`:''}`)}
    catch{setNotice('Could not restore items. Try Undo again.');}
  };

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <h1 className="text-2xl md:text-3xl font-extrabold text-white mb-2">My List</h1>
      <p className="text-sm text-zinc-400 mb-8">
        Your saved music, DJ mixes, podcasts, playlists, films, series, anime, sports and live TV. Saved on this device for this profile; not automatically synced. Watch plan labels are chosen by you, not verified viewing progress. They can remain after a title is removed; clear them in Settings.
      </p>

      <div className="mb-6 flex flex-wrap gap-2"><Link href="/my-collections" className="inline-block rounded bg-white/10 px-4 py-2 text-sm font-semibold">My collections →</Link><Link href="/episodes" className="inline-block rounded bg-white/10 px-4 py-2 text-sm font-semibold">My episodes →</Link></div>
      {items.length>0&&<div className="mb-5 flex flex-wrap items-center gap-3"><label className="text-sm text-zinc-300">Sort <select aria-label="Sort saved items" value={sort} onChange={e=>{setSort(e.target.value==='title'?'title':'saved');setLimit(48)}} className="ml-2 rounded bg-zinc-800 px-3 py-2 text-sm text-white"><option value="saved">Saved order</option><option value="title">Title A–Z</option></select></label><button type="button" onClick={()=>{setEditing(v=>!v);setSelected([]);setConfirming(false)}} className="rounded bg-white/10 px-4 py-2 text-sm font-semibold">{editing?'Done selecting':'Select items'}</button></div>}
      {notice&&<div role="status" className="mb-4 flex flex-wrap items-center gap-3 text-sm text-zinc-300"><span>{notice}</span>{undo.length>0&&<button type="button" onClick={undoRemove} className="rounded bg-white/10 px-3 py-2 font-semibold text-white">Undo removal</button>}{undo.length>0&&<span className="text-xs text-zinc-400">Available until you leave this page.</span>}</div>}
      {editing&&<div className="mb-5 rounded-lg border border-white/10 bg-zinc-900 p-4"><div className="flex flex-wrap items-center gap-3"><span className="text-sm">{selected.length} selected{selected.some(id=>!visible.some(x=>x.id===id))?' (includes hidden items)':''}</span><button type="button" onClick={()=>setSelected(old=>Array.from(new Set([...old,...visible.map(x=>x.id)])))} disabled={!visible.length} className="rounded bg-white/10 px-3 py-2 text-sm disabled:opacity-40">Select visible</button><button type="button" onClick={()=>{setSelected([]);setConfirming(false)}} disabled={!selected.length} className="rounded bg-white/10 px-3 py-2 text-sm disabled:opacity-40">Clear selection</button><button type="button" onClick={()=>setConfirming(true)} disabled={!selected.length} className="rounded bg-red-800 px-3 py-2 text-sm font-semibold disabled:opacity-40">Remove selected</button></div><div className="mt-4 flex flex-wrap items-center gap-2"><label htmlFor="collection-target" className="text-sm text-zinc-300">Add selected to collection</label><select id="collection-target" value={targetCollection} onChange={e=>setTargetCollection(e.target.value)} className="rounded bg-zinc-800 px-3 py-2 text-sm"><option value="">Choose collection</option>{collections.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select><button type="button" onClick={addSelected} disabled={!selected.length||!collections.some(c=>c.id===targetCollection)} className="rounded bg-white/10 px-3 py-2 text-sm disabled:opacity-40">Add selected</button><Link href="/my-collections" className="text-xs underline text-zinc-400">Manage collections</Link>{collectionError&&<span role="alert" className="text-xs text-amber-300">Collections unavailable; no changes made.</span>}</div>{collectionNotice&&<p role="status" className="mt-2 text-sm text-zinc-300">{collectionNotice}</p>}<div className="mt-4 flex flex-wrap items-center gap-2"><label htmlFor="bulk-plan" className="text-sm text-zinc-300">Set selected watch labels</label><select id="bulk-plan" value={bulkPlan} onChange={e=>setBulkPlan(e.target.value as PlanStatus|'clear')} disabled={!plan} className="rounded bg-zinc-800 px-3 py-2 text-sm disabled:opacity-40"><option value="want">Want to watch</option><option value="watching">Watching</option><option value="finished">Finished</option><option value="clear">Clear label</option></select><button type="button" onClick={()=>applyPlan(selected,bulkPlan)} disabled={!plan||!selected.length} className="rounded bg-white/10 px-3 py-2 text-sm disabled:opacity-40">Apply watch label</button><span className="text-xs text-zinc-400">Supported saved TMDB titles only, including hidden selections.</span></div>{confirming&&<div className="mt-4 rounded border border-red-400/30 p-3"><p className="text-sm">Remove {selected.length} selected {selected.length===1?'item':'items'} from {activeProfile.name}&apos;s My List? Other profiles are not affected.</p><div className="mt-3 flex gap-3"><button type="button" onClick={()=>remove(selected)} className="rounded bg-red-700 px-3 py-2 text-sm font-semibold">Confirm removal</button><button type="button" onClick={()=>setConfirming(false)} className="rounded bg-white/10 px-3 py-2 text-sm">Cancel</button></div></div>}</div>}
      {planNotice&&<p role="status" className="mb-4 text-sm text-zinc-300">{planNotice}</p>}{planReady&&!plan&&<p role="alert" className="mb-4 text-sm text-amber-300">Watch plan labels are unavailable. Your saved items are shown without a watch-label filter; no labels were changed.</p>}
      {ready && <div role="group" aria-label="Saved content categories" className="mb-4 flex gap-2 overflow-x-auto pb-2">
        {["All", ...categories].map(category => <button key={category} type="button" onClick={() => {setGroup(category);setLimit(48)}} aria-pressed={group === category} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${group === category ? "bg-white text-black" : "bg-zinc-900 text-zinc-200 border border-white/15"}`}>{category}</button>)}
      </div>}
      {ready && <details className="mb-6 rounded-lg bg-zinc-900/70 px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Search & filters {search||group!=="All"||planFilter!=="all"?"· Active":""} ▾</summary><div className="mt-3 flex flex-wrap gap-2"><label className="sr-only" htmlFor="list-search">Search My List</label><input id="list-search" placeholder="Search My List" value={search} onChange={e=>{setSearch(e.target.value);setLimit(48)}} className="rounded bg-zinc-900 px-3 py-2 text-sm"/><label className="sr-only" htmlFor="list-category">Category</label><select id="list-category" value={group} onChange={e=>{setGroup(e.target.value);setLimit(48)}} className="rounded bg-zinc-900 px-3 py-2 text-sm"><option>All</option>{categories.map(g=><option key={g}>{g}</option>)}</select><label className="sr-only" htmlFor="watch-plan-filter">Watch label filter</label><select id="watch-plan-filter" value={planFilter} disabled={!plan} onChange={e=>{setPlanFilter(e.target.value as PlanFilter);setLimit(48)}} className="rounded bg-zinc-900 px-3 py-2 text-sm disabled:opacity-40"><option value="all">All watch labels</option><option value="unset">No label</option><option value="want">Want to watch</option><option value="watching">Watching</option><option value="finished">Finished</option></select><button onClick={()=>{setSearch("");setGroup("All");setPlanFilter('all');setLimit(48)}} className="text-xs underline text-zinc-400">Clear</button></div><p className="mt-2 text-xs text-zinc-500">Watch-label filters apply only to supported saved TMDB movies, series and anime. <Link href="/settings#watch-plan-labels" className="underline">Manage labels in Settings</Link>.</p></details>}
      {ready&&items.length>0&&<p role="status" className="mb-5 text-xs text-zinc-400">Showing {visible.length} of {matching.length} matching {matching.length===1?'item':'items'}{search.trim()?` · ${categoryTotal} saved in ${group}`:''}. {matching.length>visible.length?'Show more to include additional items in selection and playback.':''}</p>}
      {ready&&items.length>0&&!visible.length&&<div className="mb-6 rounded-xl border border-white/10 bg-[#14141a] p-6 text-sm text-zinc-400">{categoryTotal===0&&group!=='All'?`No saved ${group} yet.`:'No saved items match these filters.'}</div>}
      {!ready ? <p className="text-sm text-zinc-400">Loading My List…</p> : items.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-[#14141a] p-10 text-center">
          <p className="text-sm text-zinc-400">
            {group!=="All"?`No saved ${group} yet. `:""}Your list is empty. Open any item and click &ldquo;+ My List&rdquo; to save it here.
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
                {editing&&<label className="mb-2 flex items-center gap-2 rounded bg-white/10 p-2 text-xs"><input type="checkbox" aria-label={`Select ${item.title}`} checked={selected.includes(item.id)} onChange={e=>{const checked=e.target.checked;setConfirming(false);setSelected(old=>checked?Array.from(new Set([...old,item.id])):old.filter(id=>id!==item.id))}}/>Select</label>}
                {canPlan(item.id)&&<label className="mb-2 block text-[11px] text-zinc-400">Watch label<select aria-label={`Watch label: ${item.title}`} disabled={!plan} value={plan?.[item.id]||'clear'} onChange={e=>applyPlan([item.id],e.target.value as PlanStatus|'clear')} className="mt-1 block w-full rounded bg-zinc-800 px-2 py-2 text-xs text-white disabled:opacity-40"><option value="clear">Not set</option><option value="want">Want to watch</option><option value="watching">Watching</option><option value="finished">Finished</option></select></label>}
                {savedEntertainmentDetails(item)&&<button type="button" aria-label={`Details: ${item.title}`} onClick={()=>setDetails(item)} className="mb-2 w-full rounded bg-white/10 py-2 text-xs font-semibold text-white">Details</button>}
                <button
                  type="button"
                  onClick={() => remove([item.id])}
                  className="w-full rounded bg-white/5 py-1 text-[11px] font-semibold text-zinc-300 hover:bg-white/15"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div></section>)}{matching.length>visible.length&&<button type="button" onClick={()=>setLimit(n=>n+48)} className="rounded bg-white/10 px-5 py-3 text-sm font-semibold text-white">Show more saved items</button>}</div>
      )}
      {details&&savedEntertainmentDetails(details)&&<EntertainmentDetails item={savedEntertainmentDetails(details)!} original={details} queue={visible} onClose={closeDetails}/>}
    </div>
  );
}
