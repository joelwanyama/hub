"use client";

import React, {Suspense, useCallback, useEffect, useState} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import type {EntertainmentItem} from '@/app/api/entertainment/route';
import type {DiscoverFormat, DiscoverItem} from '@/app/api/discover/route';
import {EntertainmentDetails, entertainmentPlayable} from '@/components/EntertainmentDetails';
import {useGlobalPlayer} from '@/components/GlobalPlayerContext';

type Category='films'|'series'|'anime';
type TitleResult={items:EntertainmentItem[]; status:'loading'|'ready'|'error'};
const categories: {id:Category; label:string}[]=[{id:'films',label:'Films'},{id:'series',label:'Series'},{id:'anime',label:'Anime'}];
const formats:{id:DiscoverFormat;label:string}[]=[{id:'all',label:'All'},{id:'music',label:'Music'},{id:'mix',label:'Mixes'},{id:'podcast',label:'Podcasts'},{id:'video',label:'Video'},{id:'playlist',label:'Playlists'}];
function SearchResultsInner(){
 const router=useRouter(), params=useSearchParams(), {playItem}=useGlobalPlayer();
 const q=params.get('q')?.trim().slice(0,80)||'';
 const format=(formats.some(x=>x.id===params.get('format'))?params.get('format'):'all') as DiscoverFormat;
 const requested=params.get('scope');
 const scope=categories.some(x=>x.id===requested)?requested as Category:null;
 const [titles,setTitles]=useState<Partial<Record<Category,TitleResult>>>({});
 const [items,setItems]=useState<DiscoverItem[]>([]);
 const [videoState,setVideoState]=useState<'loading'|'ready'|'error'>('ready');
 const [selected,setSelected]=useState<EntertainmentItem|null>(null);
 const [retry,setRetry]=useState(0);
 const [searchText,setSearchText]=useState(q);
 useEffect(()=>setSearchText(q),[q]);
 const close=useCallback(()=>setSelected(null),[]);
 function submitSearch(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  const value=searchText.trim().slice(0,80);
  if(!value){router.push('/search');return}
  const p=new URLSearchParams({q:value});
  if(scope)p.set('scope',scope);
  router.push(`/search?${p}`);
 }
 function searchAllTitles(){const p=new URLSearchParams(params.toString());p.delete('scope');router.push(`/search?${p}`)}
 useEffect(()=>{
  if(!q){setTitles({});return}
  const controller=new AbortController();
  const groups=scope?[scope]:categories.map(x=>x.id);
  setTitles(Object.fromEntries(groups.map(id=>[id,{items:[],status:'loading'}])));
  const start=window.setTimeout(()=>{
   for(const category of groups){
    fetch(`/api/entertainment?category=${category}&search=1&filter=${encodeURIComponent(q)}`,{signal:controller.signal})
     .then(async r=>{if(!r.ok)throw Error();return r.json()})
     .then(data=>{if(!controller.signal.aborted)setTitles(previous=>({...previous,[category]:{items:Array.isArray(data.items)?data.items:[],status:'ready'}}))})
     .catch(()=>{if(!controller.signal.aborted)setTitles(previous=>({...previous,[category]:{items:[],status:'error'}}))});
   }
  },350);
  const deadline=window.setTimeout(()=>{setTitles(previous=>Object.fromEntries(Object.entries(previous).map(([id,result])=>[id,result?.status==='loading'?{items:[],status:'error'}:result])));controller.abort()},15350);
  return()=>{clearTimeout(start);clearTimeout(deadline);controller.abort()};
 },[q,scope,retry]);
 useEffect(()=>{
  if(!q){setItems([]);setVideoState('ready');return}
  const controller=new AbortController();setItems([]);setVideoState('loading');
  const start=window.setTimeout(()=>{
   fetch(`/api/discover?q=${encodeURIComponent(q)}&format=${encodeURIComponent(format)}`,{signal:controller.signal})
    .then(async r=>{if(!r.ok)throw Error();return r.json()})
    .then(data=>{if(!controller.signal.aborted){setItems(Array.isArray(data.items)?data.items:[]);setVideoState('ready')}})
    .catch(()=>{if(!controller.signal.aborted)setVideoState('error')});
  },350);
  const deadline=window.setTimeout(()=>{setVideoState(previous=>previous==='loading'?'error':previous);controller.abort()},15350);
  return()=>{clearTimeout(start);clearTimeout(deadline);controller.abort()};
 },[q,format,retry]);
 function changeFormat(next:DiscoverFormat){const p=new URLSearchParams(params.toString());p.set('format',next);router.push(`/search?${p}`)}
 const groups=scope?categories.filter(c=>c.id===scope):categories;
 const queue=Object.values(titles).flatMap(r=>r?.items||[]).map(entertainmentPlayable).filter((x):x is DiscoverItem=>!!x);
 return <main className="min-h-screen bg-[#0b0b0f] pt-24 pb-24 px-4 md:px-10 mx-auto max-w-[1600px]">
  <h1 className="text-2xl md:text-3xl font-bold text-white">{q?`Results for “${q}”`:'Search Hub'}</h1>
  <form onSubmit={submitSearch} role="search" className="mt-4 flex w-full max-w-xl gap-2">
   <label htmlFor="hub-page-search" className="sr-only">Search Hub</label>
   <input id="hub-page-search" type="search" maxLength={80} value={searchText} onChange={event=>setSearchText(event.target.value)} placeholder="Titles, music, podcasts and more" className="min-w-0 flex-1 rounded-lg border border-white/20 bg-zinc-900 px-3 py-3 text-sm text-white placeholder:text-zinc-400 focus:outline-2 focus:outline-white"/>
   <button type="submit" className="rounded-lg bg-white px-4 py-3 text-sm font-bold text-black">Search</button>
  </form>
  {!q?<p className="mt-3 text-sm text-zinc-400">Find films, series, anime, music, podcasts and videos.</p>:<>
   <p className="mt-3 text-sm text-zinc-400">Explore titles and videos from different sources. Playback availability varies.</p>
   {scope&&<p className="mt-3 text-sm text-zinc-300">Title results are limited to {categories.find(c=>c.id===scope)?.label}. <button type="button" onClick={searchAllTitles} className="font-semibold text-white underline">Search all titles</button></p>}
   <div className="mt-7 space-y-7" aria-label="Title results">{groups.map(({id,label})=>{const result=titles[id];return <section key={id} aria-label={`${label} results`}>
    <h2 className="text-lg font-bold text-white">{label}</h2>
    {result?.status==='loading'||!result?<p role="status" className="mt-3 text-sm text-zinc-400">Searching {label.toLowerCase()}…</p>:result.status==='error'?<p role="status" className="mt-3 text-sm text-amber-300">{label} are temporarily unavailable. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Try again</button></p>:!result.items.length?<p className="mt-3 text-sm text-zinc-500">No {label.toLowerCase()} found.</p>:<div className="mt-3 flex gap-3 overflow-x-auto pb-2">{result.items.map(item=><button key={item.id} type="button" aria-label={`Details: ${item.title}`} onClick={()=>setSelected(item)} className="w-32 sm:w-40 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-zinc-900 text-left hover:border-white/40 focus-visible:outline-2 focus-visible:outline-white">{item.posterUrl?<img src={item.posterUrl} alt="" loading="lazy" className="aspect-[2/3] w-full object-cover"/>:<div className="aspect-[2/3] bg-zinc-800"/>}<span className="block p-2 text-sm font-semibold line-clamp-2">{item.title}</span>{item.year&&<span className="block px-2 pb-2 text-xs text-zinc-400">{item.year}</span>}</button>)}</div>}
   </section>})}</div>
   <section className="mt-9" aria-label="YouTube video results"><h2 className="text-xl font-bold text-white">Videos from YouTube</h2><p className="mt-1 text-xs text-zinc-400">Music, mixes, podcasts and more.</p>
    <div className="mt-4 mb-6 flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-white/10 pb-2">{formats.map(tab=><button key={tab.id} type="button" onClick={()=>changeFormat(tab.id)} aria-pressed={format===tab.id} className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold ${format===tab.id?'bg-white text-black':'bg-white/5 text-zinc-300 hover:bg-white/15'}`}>{tab.label}</button>)}</div>
    {videoState==='loading'?<p role="status" className="text-sm text-zinc-400">Searching videos…</p>:videoState==='error'?<p role="status" className="text-sm text-amber-300">Videos are temporarily unavailable. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Try again</button></p>:items.length===0?<p className="text-sm text-zinc-400">No videos found. Try another search.</p>:<div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">{items.map(item=><button key={`${item.kind}-${item.id}`} type="button" onClick={()=>playItem(item,items)} aria-label={`Play ${item.title}`} className="group overflow-hidden rounded-md border border-[#2a2b36] bg-[#14141a] text-left hover:border-[#686c82]"><div className="relative aspect-video w-full bg-black">{item.thumbnailUrl&&<img src={item.thumbnailUrl} alt="" loading="lazy" className="h-full w-full object-cover"/>}<span className="absolute top-2 left-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">{item.format}</span><span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">{item.durationLabel}</span></div><div className="p-2.5"><p className="line-clamp-2 text-xs font-bold text-white">{item.title}</p><p className="truncate text-[11px] text-zinc-400 mt-0.5">{item.creator}</p></div></button>)}</div>}
   </section>
  </>}
  {selected&&<EntertainmentDetails item={selected} queue={queue} onClose={close}/>}
 </main>
}
export default function SearchPage(){return <Suspense fallback={<div className="min-h-screen bg-[#0b0b0f] pt-24 px-4 text-zinc-400">Loading search…</div>}><SearchResultsInner/></Suspense>}
