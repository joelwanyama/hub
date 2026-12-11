"use client";
import React,{useEffect,useMemo,useState} from 'react';
import Link from 'next/link';
import {useHub} from '@/lib/store';
import {getSavedList,MY_LIST_CHANGED_EVENT} from '@/lib/myList';
import type {DiscoverItem} from '@/app/api/discover/route';
import {useGlobalPlayer} from '@/components/GlobalPlayerContext';
import {SaveButton} from '@/components/SaveButton';

/** Saved channels live in the same profile-scoped My List as every other item. */
export function SavedChannels(){
 const {activeProfile}=useHub(),{playItem}=useGlobalPlayer();
 const [stored,setStored]=useState<{profile:string;items:DiscoverItem[]}>({profile:'',items:[]}),[search,setSearch]=useState(''),[sort,setSort]=useState('saved');
 const items=stored.profile===activeProfile.id?stored.items:[];
 useEffect(()=>{const update=()=>setStored({profile:activeProfile.id,items:getSavedList(activeProfile.id).filter(x=>typeof x.id==='string'&&x.id.startsWith('livetv-'))});update();window.addEventListener(MY_LIST_CHANGED_EVENT,update);window.addEventListener('focus',update);return()=>{window.removeEventListener(MY_LIST_CHANGED_EVENT,update);window.removeEventListener('focus',update)}},[activeProfile.id]);
 useEffect(()=>{setSearch('');setSort('saved')},[activeProfile.id]);
 const visible=useMemo(()=>{const term=search.trim().toLowerCase(),list=items.filter(x=>`${x.title} ${x.creator}`.toLowerCase().includes(term));if(sort==='az')list.sort((a,b)=>a.title.localeCompare(b.title));if(sort==='za')list.sort((a,b)=>b.title.localeCompare(a.title));return list},[items,search,sort]);
 return <section aria-label="Saved channels" className="mt-6"><h2 className="text-xl font-bold">Saved channels</h2><p className="mt-2 max-w-3xl text-sm text-zinc-400">Saved in My List for {activeProfile.name} on this device, regardless of country filters. Channels may become unavailable or change their stream.</p>
 {!items.length?<div className="mt-6 rounded-xl border border-white/10 bg-zinc-900 p-6 text-sm text-zinc-300"><p>No saved channels yet. Save a channel from Browse channels or its player.</p><Link href="/my-list" className="mt-3 inline-block underline">Open My List →</Link></div>:<><div className="mt-5 flex flex-wrap gap-3"><label className="min-w-[180px] grow text-xs text-zinc-400">Search saved channels<br/><input aria-label="Search saved channels" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name or category" className="mt-1 w-full rounded bg-zinc-800 px-3 py-2 text-sm text-white"/></label><label className="text-xs text-zinc-400">Sort<br/><select aria-label="Sort saved channels" value={sort} onChange={e=>setSort(e.target.value)} className="mt-1 rounded bg-zinc-800 px-3 py-2 text-sm text-white"><option value="saved">Recently saved</option><option value="az">A–Z</option><option value="za">Z–A</option></select></label></div><p className="mt-4 text-xs text-zinc-500">{visible.length} of {items.length} saved channels</p>{!visible.length?<p className="mt-6 text-sm text-zinc-400">No saved channels match your search.</p>:<div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{visible.map(ch=><div key={ch.id} className="rounded-xl border border-white/10 bg-zinc-900 p-3"><button type="button" onClick={()=>playItem(ch,visible)} className="w-full text-left"><div className="flex h-20 items-center justify-center rounded bg-white/[.04]">{ch.thumbnailUrl?<img src={ch.thumbnailUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-h-16 max-w-full object-contain"/>:<span className="text-2xl" aria-hidden="true">📺</span>}</div><p className="mt-3 line-clamp-2 text-sm font-semibold">{ch.title}</p><p className="mt-1 truncate text-xs text-zinc-500">{ch.creator||'Channel'}</p></button><div className="mt-3"><SaveButton item={ch} variant="pill"/></div></div>)}</div>}</>}
 </section>;
}
