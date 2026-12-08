"use client";
import React, { useEffect, useRef, useState } from 'react';

type Season = { number: number; name: string; count: number };
type Episode = { number: number; name: string; stillUrl?: string; overview?: string; runtime?: number | null; airDate?: string };
export function SeriesEpisodes({id, season, episode, onSeason, onEpisode}: {id:string; season:number; episode:number; onSeason:(n:number)=>void; onEpisode:(n:number)=>void}) {
  const [seasons,setSeasons]=useState<Season[]>([]), [episodes,setEpisodes]=useState<Episode[]>([]), [error,setError]=useState('');
  const currentSeason=useRef(season); currentSeason.current=season;
  useEffect(()=>{
    const c=new AbortController(); setSeasons([]); setError('');
    fetch(`/api/tv/${encodeURIComponent(id)}`,{signal:c.signal}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{setSeasons(d.seasons||[]);if(d.seasons?.length&&!d.seasons.some((x:Season)=>x.number===currentSeason.current))onSeason(d.seasons[0].number)}).catch(e=>{if(e.name!=='AbortError')setError('Episode details are unavailable.')});
    return()=>c.abort();
  // Season changes should not refetch the series metadata.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[id]);
  useEffect(()=>{
    const c=new AbortController(); setEpisodes([]);
    fetch(`/api/tv/${encodeURIComponent(id)}?season=${season}`,{signal:c.signal}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(d=>setEpisodes(d.episodes||[])).catch(e=>{if(e.name!=='AbortError')setError('Episode details are unavailable.')});
    return()=>c.abort();
  },[id,season]);
  return <section className="border-t border-white/10 bg-zinc-950 px-4 py-5 md:px-7">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-red-400">Keep watching</p><h4 className="mt-1 text-xl font-bold text-white">Episodes</h4></div>{seasons.length>0&&<label className="text-sm text-zinc-300">Season <select aria-label="Season" value={season} onChange={e=>onSeason(Number(e.target.value))} className="ml-2 rounded-lg border border-white/10 bg-zinc-800 p-2">{seasons.map(s=><option key={s.number} value={s.number}>{s.name}</option>)}</select></label>}</div>
    {error&&<p role="status" className="mt-3 text-sm text-zinc-400">{error}</p>}
    <div className="mt-4 flex gap-3 overflow-x-auto pb-3" aria-label="Episodes">
      {episodes.map(e=><button key={e.number} type="button" aria-label={`${e.number}. ${e.name}`} onClick={()=>onEpisode(e.number)} aria-pressed={episode===e.number} className={`group w-52 shrink-0 overflow-hidden rounded-lg border text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${episode===e.number?'border-red-500 bg-zinc-800':'border-white/10 bg-zinc-900 hover:border-white/40'}`}>
        <div className="relative aspect-video overflow-hidden bg-gradient-to-br from-zinc-700 to-zinc-950">{e.stillUrl&&<img src={e.stillUrl} alt="" loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105"/>}<span className="absolute bottom-2 left-2 rounded bg-black/80 px-2 py-1 text-[10px] font-bold text-white">{episode===e.number?'▶ SELECTED':`EP ${e.number}`}</span>{!!e.runtime&&<span className="absolute bottom-2 right-2 rounded bg-black/80 px-2 py-1 text-[10px] text-white">{e.runtime}m</span>}</div>
        <div className="p-3"><p className="line-clamp-2 text-sm font-bold text-white">{e.number}. {e.name}</p>{e.overview&&<p className="mt-1 line-clamp-2 text-xs leading-relaxed text-zinc-400">{e.overview}</p>}</div>
      </button>)}
    </div>
  </section>;
}
