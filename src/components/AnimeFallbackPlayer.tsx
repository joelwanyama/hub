"use client";
import React, {useEffect, useState} from 'react';

type Match={id:number;type:'tv'|'movie';title:string;year:string};
export function AnimeFallbackPlayer({title}:{title:string}) {
 const [matches,setMatches]=useState<Match[]>([]);
 const [choice,setChoice]=useState('');
 const [season,setSeason]=useState(1),[episode,setEpisode]=useState(1);
 const [playing,setPlaying]=useState(false);
 const [status,setStatus]=useState('Finding this title…');
 useEffect(()=>{
  const controller=new AbortController();
  setMatches([]);setChoice('');setPlaying(false);setSeason(1);setEpisode(1);setStatus('Finding this title…');
  fetch(`/api/anime/fallback?title=${encodeURIComponent(title)}`,{signal:controller.signal})
   .then(r=>{if(!r.ok)throw new Error('Title search failed');return r.json()})
   .then(d=>{
    if(controller.signal.aborted)return;
    const results:Match[]=Array.isArray(d.results)?d.results:[];
    setMatches(results);
    const normalize=(v:string)=>v.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
    const exact=results.filter(m=>normalize(m.title)===normalize(title));
    if(exact.length===1){setChoice(`${exact[0].type}-${exact[0].id}`);setPlaying(true);setStatus('');}
    else setStatus(results.length?'Choose a matching title.':'No matching title found.');
   })
   .catch(()=>{if(!controller.signal.aborted)setStatus('Could not find this title right now.');});
  return()=>controller.abort();
 },[title]);
 const match=matches.find(m=>`${m.type}-${m.id}`===choice);
 const src=match ? match.type==='movie' ? `https://vidsrc.to/embed/movie/${match.id}` : `https://vidsrc.to/embed/tv/${match.id}/${season}/${episode}` : '';
 const valid=(value:string,max:number)=>{const x=Number(value);return Number.isFinite(x)?Math.min(max,Math.max(1,Math.trunc(x))):1};
 return <section className="mb-5 rounded-lg border border-white/10 bg-zinc-900 p-4">
  <h4 className="text-sm font-bold text-white">Watch anime</h4>
  <p className="mt-1 text-xs text-zinc-400">Playback may contain ads.</p>
  <p className="mt-2 text-xs text-zinc-400" role="status">{status}</p>
  {!!matches.length && <div className="mt-3 flex flex-wrap gap-2 items-center">
    <select aria-label="Choose matching title" value={choice} onChange={e=>{setChoice(e.target.value);setPlaying(false)}} className="max-w-full rounded bg-zinc-800 px-2 py-2 text-sm text-white"><option value="">Choose matching title</option>{matches.map(m=><option key={`${m.type}-${m.id}`} value={`${m.type}-${m.id}`}>{m.title} {m.year?`(${m.year})`:''} · {m.type==='tv'?'TV':'Film'}</option>)}</select>
    {match?.type==='tv' && <><label className="text-xs text-zinc-300">Season <input aria-label="Season" type="number" min="1" max="200" value={season} onChange={e=>{setSeason(valid(e.target.value,200))}} className="w-16 rounded bg-zinc-800 p-2 text-white" /></label><label className="text-xs text-zinc-300">Episode <input aria-label="Episode" type="number" min="1" max="10000" value={episode} onChange={e=>{setEpisode(valid(e.target.value,10000))}} className="w-20 rounded bg-zinc-800 p-2 text-white" /></label></>}
    {match && <button type="button" onClick={()=>setPlaying(true)} className="rounded bg-red-700 px-4 py-2 text-sm font-bold">Play</button>}
  </div>}
  {playing && match && <div className="mt-4 aspect-video w-full bg-black"><iframe title={`${match.title} alternate player`} src={src} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen className="h-full w-full border-0" /></div>}
 </section>;
}
