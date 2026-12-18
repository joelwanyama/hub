"use client";
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {normalizeMatches,leaguePriority,matchTime,type Match} from '@/lib/sportsListing';
import { useHub } from '@/lib/store';
import { recordHistory } from '@/lib/history';
import { SaveButton } from '@/components/SaveButton';
import type { DiscoverItem } from '@/app/api/discover/route';
import {readSportsFollowsForEdit,toggleSportsFollow,SPORTS_FOLLOWS_EVENT,type SportsFollows} from '@/lib/sportsFollows';
import Link from 'next/link';

type Tab = 'all'|'live'|'upcoming';

export default function SportsPage(){const {activeProfile,hydrated}=useHub();if(!hydrated)return <main className="min-h-screen bg-[#0b0b0f] pt-32 px-4 text-sm text-zinc-400">Loading profile…</main>;return <SportsContent key={activeProfile.id}/> }
function SportsContent() {
 const {activeProfile}=useHub();
 const [matches,setMatches]=useState<Match[]>([]);
 const [pushSyncError,setPushSyncError]=useState(false);
 useEffect(()=>{const handle=(e:Event)=>setPushSyncError(!(e as CustomEvent).detail);window.addEventListener('hub:push-sync',handle);return()=>window.removeEventListener('hub:push-sync',handle)},[]);
 const [follows,setFollows]=useState<SportsFollows>({matches:[],leagues:[]}),[followsError,setFollowsError]=useState('');
 const toggleFollow=(type:'matches'|'leagues',value:string)=>{try{toggleSportsFollow(activeProfile.id,type,value);setFollowsError('')}catch(e){setFollowsError(e instanceof Error?e.message:'Could not save followed sports.')}};
 useEffect(()=>{const refresh=()=>{try{setFollows(readSportsFollowsForEdit(activeProfile.id));setFollowsError('')}catch(e){setFollowsError(e instanceof Error?e.message:'Could not read followed sports.')}};refresh();window.addEventListener(SPORTS_FOLLOWS_EVENT,refresh);return()=>window.removeEventListener(SPORTS_FOLLOWS_EVENT,refresh)},[activeProfile.id]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [selected,setSelected]=useState<Match|null>(null);
 const [filter,setFilter]=useState('All competitions');
 const [search,setSearch]=useState('');
 const [tab,setTab]=useState<Tab>('all');
 const [followingOnly,setFollowingOnly]=useState(false);const [refreshing,setRefreshing]=useState(false);const inFlight=useRef<AbortController|null>(null);
 useEffect(()=>{setFollowingOnly(false);setSelected(null);setFilter('All competitions');setSearch('');setTab('all')},[activeProfile.id]);
 const [updated,setUpdated]=useState<Date|null>(null);
 const refresh=useCallback(()=>{
   inFlight.current?.abort();const controller=new AbortController();inFlight.current=controller;setRefreshing(true);let timedOut=false;
   const timeout=window.setTimeout(()=>{timedOut=true;controller.abort()},20000);
   fetch('/api/sports',{cache:'no-store',signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();const data=await r.json();const at=typeof data.updatedAt==='string'?Date.parse(data.updatedAt):NaN;return {items:normalizeMatches(data.matches),at:Number.isFinite(at)?new Date(at):null}}).then(({items,at})=>{
     if(controller.signal.aborted||inFlight.current!==controller)return;setMatches(items);setError('');setUpdated(at);
   }).catch(()=>{if(inFlight.current===controller&&(!controller.signal.aborted||timedOut))setError('Sports listings are temporarily unavailable.')}).finally(()=>{
     clearTimeout(timeout);if(inFlight.current===controller){inFlight.current=null;setLoading(false);setRefreshing(false)}
   });
 },[]);
 useEffect(()=>{refresh();const timer=window.setInterval(()=>{if(!inFlight.current)refresh()},60000);return()=>{clearInterval(timer);inFlight.current?.abort();inFlight.current=null}},[refresh]);
 const leagues=useMemo(()=>Array.from(new Set(matches.map(x=>x.league))).sort((a,b)=>a.localeCompare(b)),[matches]);
 const visible=useMemo(()=>{
   const term=search.trim().toLowerCase();
   return matches.filter(m=>(tab==='all'||m.group===tab)&&(filter==='All competitions'||m.league===filter)&&(!followingOnly||follows.matches.includes(m.id)||follows.leagues.includes(m.league))&&(!term||`${m.home} ${m.away} ${m.league}`.toLowerCase().includes(term)));
 },[matches,tab,filter,search,followingOnly,follows]);
 const groups=useMemo(()=>{
   return (['live','upcoming'] as const).map(group=>({group, leagues:Array.from(new Set(visible.filter(m=>m.group===group).map(m=>m.league))).sort((a,b)=>leaguePriority(a)-leaguePriority(b)||a.localeCompare(b)).map(league=>({league,items:visible.filter(m=>m.group===group && m.league===league)}))})).filter(section=>section.leagues.length>0);
 },[visible]);
 const liveCount=matches.filter(x=>x.group==='live').length;
 const upcomingCount=matches.filter(x=>x.group==='upcoming').length;
 const saved:DiscoverItem|null=selected?{id:`sports-${selected.id}`,kind:'video',format:'video',title:`${selected.home} vs ${selected.away}`,creator:selected.league,thumbnailUrl:'',durationLabel:selected.status,viewCount:'',embedUrl:selected.url,watchUrl:selected.url}:null;
 return <main className="min-h-screen bg-[#0b0b0f] text-white px-4 md:px-10 pt-32 pb-16 mx-auto max-w-[1600px]">
  <div className="mb-8"><p className="text-xs font-bold text-red-400 uppercase tracking-[.2em]">Hub Sports · Football</p><h1 className="mt-2 text-3xl md:text-4xl font-extrabold">Your match centre</h1><p className="mt-3 text-sm text-zinc-400 max-w-2xl">Follow matches and competitions on this device. Status and scores come from the source and may be delayed or inaccurate.</p></div>
  <div className="mb-4 flex flex-wrap items-center gap-3 text-sm text-zinc-300"><span>{followsError?'Followed sports unavailable':`${follows.matches.length} matches · ${follows.leagues.length} competitions followed`}</span><Link href="/settings" className="underline">Alert settings</Link></div>
  {followsError && <p role="alert" className="mb-3 text-sm text-amber-300">{followsError}</p>}
  {pushSyncError && <p role="status" className="mb-3 text-sm text-amber-300">Couldn’t update alerts yet. Hub will retry.</p>}
  <div className="rounded-xl border border-white/10 bg-[#15151c] p-4 md:p-5">
    <div className="flex flex-wrap gap-2" role="group" aria-label="Match status">
      {([{id:'all',label:'All',count:matches.length},{id:'live',label:'Live',count:liveCount},{id:'upcoming',label:'Upcoming',count:upcomingCount}] as const).map(t=><button key={t.id} type="button" aria-pressed={tab===t.id} onClick={()=>setTab(t.id)} className={`rounded-full px-4 py-2 text-sm font-semibold transition ${tab===t.id?'bg-white text-black':'bg-white/5 text-zinc-300 hover:bg-white/10'}`}>{t.label} <span className="ml-1 opacity-60">{t.count}</span></button>)}
      <button type="button" aria-pressed={followingOnly} onClick={()=>setFollowingOnly(v=>!v)} className={`rounded-full px-4 py-2 text-sm font-semibold ${followingOnly?'bg-white text-black':'bg-white/5 text-zinc-300'}`}>Following only</button>
    </div>
    {followingOnly&&<p className="mt-3 text-xs text-zinc-400">Showing followed matches and competitions present in the current feed.</p>}
    <details className="mt-3"><summary className="cursor-pointer text-sm font-semibold text-zinc-300">Search & competition {search||filter!=='All competitions'?'· Active':''} ▾</summary><div className="mt-3 flex flex-col gap-3 sm:flex-row">
      <label className="sr-only" htmlFor="sports-search">Search teams or competitions</label><input id="sports-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search teams or competitions" className="min-w-0 flex-1 rounded-lg border border-white/15 bg-black/30 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500" />
      <label className="sr-only" htmlFor="sports-competition">Competition</label><select id="sports-competition" value={filter} onChange={e=>setFilter(e.target.value)} className="rounded-lg border border-white/15 bg-zinc-900 px-3 py-2.5 text-sm text-white"><option>All competitions</option>{leagues.map(l=><option key={l}>{l}</option>)}</select>
    </div><button onClick={()=>{setSearch('');setFilter('All competitions');setFollowingOnly(false)}} className="mt-2 text-xs underline text-zinc-400">Clear match filters</button></details>
    <div className="mt-3 flex flex-wrap items-center gap-3"><p className="text-xs text-zinc-500">Source: Camel Live · Checks approximately every minute{updated ? ` · Last updated ${updated.toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}` : ''}</p><button type="button" onClick={refresh} disabled={refreshing} className="text-xs underline text-zinc-300 disabled:opacity-50">{refreshing?'Refreshing…':'Refresh matches'}</button></div>
  </div>
  {updated && Date.now()-updated.getTime()>180000 && <p role="status" className="mt-4 text-sm text-amber-300">Match updates are delayed. Showing the last available listings.</p>}
  {loading ? <p className="mt-8 text-zinc-400">Loading sports…</p> : error && !matches.length ? <p className="mt-8 text-amber-300">{error} <a className="underline" href="https://www.camel1.tv/" target="_blank" rel="noopener noreferrer">Open Camel Live</a></p> : <>
    {error && <p className="mt-4 text-sm text-amber-300">{error} Showing the last retrieved listings.</p>}
    {!groups.length ? <div className="mt-8 rounded-xl border border-white/10 p-8 text-center text-sm text-zinc-400">No matches for these filters. Try another team or competition.</div> : groups.map(section=><section key={section.group} className="mt-9">
      <div className="flex items-center gap-3"><h2 className="text-xl font-bold">{section.group==='live'?'Live matches':'Upcoming fixtures'}</h2><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${section.group==='live'?'bg-red-600/20 text-red-300':'bg-white/10 text-zinc-300'}`}>{section.leagues.reduce((n,l)=>n+l.items.length,0)}</span></div>
      <div className="mt-4 space-y-4">{section.leagues.map(({league,items})=><div key={league} className="overflow-hidden rounded-xl border border-white/10 bg-[#15151c]">
        <div className="flex items-center justify-between border-b border-white/10 bg-white/[.03] px-4 py-3"><h3 className="text-sm font-bold text-zinc-100">{league}</h3><button type="button" aria-label={`${follows.leagues.includes(league)?'Unfollow':'Follow'} ${league}`} aria-pressed={follows.leagues.includes(league)} onClick={()=>toggleFollow('leagues',league)} className={`rounded-full px-3 py-1.5 text-xs font-bold ${follows.leagues.includes(league)?'bg-white text-black':'bg-white/10 text-white'}`}>{follows.leagues.includes(league)?'✓ Following':'+ Follow'}</button></div>
        <div className="divide-y divide-white/5">{items.map(m=><div key={m.id} className="flex items-center hover:bg-white/5"><button type="button" onClick={()=>{setSelected(m);recordHistory(activeProfile.id,{id:`sports-${m.id}`,kind:'video',format:'video',title:`${m.home} vs ${m.away}`,creator:m.league,thumbnailUrl:'',durationLabel:m.status,viewCount:'',embedUrl:m.url,watchUrl:m.url})}} className="grid min-w-0 flex-1 grid-cols-[1fr_auto] items-center gap-4 px-4 py-4 text-left"><div className="min-w-0"><p className="font-semibold text-sm sm:text-base">{m.home} <span className="px-1 text-zinc-600">vs</span> {m.away}</p><p className="mt-1 text-xs text-zinc-500">{m.group==='upcoming'?matchTime(m):m.status}</p></div><span className={m.group==='live'?'text-sm font-bold text-white':'text-xs text-zinc-400'}>{m.score || 'Details'}</span></button><button type="button" aria-label={`${follows.matches.includes(m.id)?'Unfollow':'Follow'} ${m.home} vs ${m.away}`} aria-pressed={follows.matches.includes(m.id)} onClick={()=>toggleFollow('matches',m.id)} className={`mr-4 rounded-full px-3 py-2 text-xs font-semibold ${follows.matches.includes(m.id)?'bg-white text-black':'bg-white/10 text-white'}`}>{follows.matches.includes(m.id)?'✓':'+'}</button></div>)}</div>
      </div>)}</div>
    </section>)}
  </>}
  {selected && saved && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4" onClick={()=>setSelected(null)}><div role="dialog" aria-modal="true" aria-label="Match details" onClick={e=>e.stopPropagation()} className="w-full max-w-lg rounded-xl border border-white/15 bg-zinc-950 p-6"><div className="flex justify-between gap-4"><div><p className="text-xs text-red-400">{selected.league} · {selected.status}</p><h2 className="mt-2 text-xl font-bold">{selected.home} vs {selected.away}</h2><p className="mt-2 text-sm text-zinc-400">{selected.score || (selected.group==='upcoming'?matchTime(selected):'See match for time')}</p></div><button aria-label="Close match details" onClick={()=>setSelected(null)} className="self-start text-xl">✕</button></div><p className="mt-4 text-sm text-zinc-400">Open this match on Camel. A listing does not guarantee a stream; availability varies.</p><div className="mt-5 flex flex-wrap gap-2"><a href={selected.url} target="_blank" rel="noopener noreferrer" className="rounded bg-red-700 px-4 py-2 text-sm font-bold">Open Camel ↗</a><SaveButton item={saved} variant="pill" /></div></div></div>}
 </main>
}
