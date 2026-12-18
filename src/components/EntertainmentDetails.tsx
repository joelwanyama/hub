"use client";
import React,{useCallback,useEffect,useRef,useState} from 'react';
import type {EntertainmentItem} from '@/app/api/entertainment/route';
import type {DiscoverItem} from '@/app/api/discover/route';
import {useDialogBack} from '@/lib/useDialogBack';
import {useGlobalPlayer} from '@/components/GlobalPlayerContext';
import {useHub} from '@/lib/store';
import {readEpisodeSelection,saveEpisodeSelection} from '@/lib/episodeSelection';
import {SeriesEpisodes} from '@/components/SeriesEpisodes';
import {SaveButton} from '@/components/SaveButton';

export function entertainmentPlayable(item:EntertainmentItem):DiscoverItem|null {
  if (!item.trailerEmbedUrl) return null;
  return {id:item.id,kind:'video',format:'video',title:item.title,creator:item.subtitle,thumbnailUrl:item.backdropUrl||item.posterUrl,durationLabel:item.kind,viewCount:'',embedUrl:item.trailerEmbedUrl,watchUrl:item.trailerEmbedUrl};
}

/** Metadata and actions remain in context; the provider player is opened separately. */
export function EntertainmentDetails({item,queue,onClose,original,depth=0}:{item:EntertainmentItem;queue:DiscoverItem[];onClose:()=>void;original?:DiscoverItem;depth?:number}) {
  const {playItem,isExpanded,currentItem}=useGlobalPlayer();
  const startedHere=useRef(false);
  const {activeProfile}=useHub();
  const isSeries=/^tmdb-(?:tv|anime)-\d{1,10}$/.test(item.id);
  const [selection,setSelection]=useState({season:1,episode:1});
  const [episodeSaveError,setEpisodeSaveError]=useState(false);
  useEffect(()=>{setSelection(isSeries?readEpisodeSelection(activeProfile.id,item.id):{season:1,episode:1})},[item.id,activeProfile.id,isSeries]);
  const [extra,setExtra]=useState<{overview:string;genres:string[];runtime:number|null;year?:number|null;score?:string|null;cast?:string[];recommendations?:EntertainmentItem[]}|null>(null);
  const [related,setRelated]=useState<EntertainmentItem|null>(null);
  const closeRelated=useCallback(()=>setRelated(null),[]);
  const [metadataState,setMetadataState]=useState<'idle'|'loading'|'error'>('idle');
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    if(!/^(?:tmdb-(?:movie|tv|anime)|anilist)-\d{1,10}$/.test(item.id))return;
    const controller=new AbortController();setExtra(null);setMetadataState('loading');
    fetch(`/api/title/${encodeURIComponent(item.id)}`,{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{if(!controller.signal.aborted){setExtra(data);setMetadataState('idle')}}).catch(()=>{if(!controller.signal.aborted)setMetadataState('error')});
    return()=>controller.abort();
  },[item.id,retry]);
  useEffect(()=>{if(startedHere.current && !isExpanded){if(isSeries)setSelection(readEpisodeSelection(activeProfile.id,item.id));if(!currentItem)startedHere.current=false}},[isExpanded,currentItem,isSeries,activeProfile.id,item.id]);
  const closeRef=useRef<HTMLButtonElement>(null), panelRef=useRef<HTMLDivElement>(null);
  const isTopDialog=useDialogBack(true,onClose);
  useEffect(()=>{
    const before=document.activeElement instanceof HTMLElement?document.activeElement:null;
    closeRef.current?.focus();
    const key=(event:KeyboardEvent)=>{
      if(history.state?.hubPlayerOverlay||!isTopDialog())return;
      if(event.key==='Escape'){event.preventDefault();onClose();return;}
      if(event.key!=='Tab')return;
      const controls=Array.from(panelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],select:not([disabled]),[tabindex]:not([tabindex="-1"])')||[]);
      if(!controls.length)return;
      const first=controls[0],last=controls[controls.length-1];
      if(event.shiftKey && (document.activeElement===first || !panelRef.current?.contains(document.activeElement))){event.preventDefault();last.focus()}
      else if(!event.shiftKey && (document.activeElement===last || !panelRef.current?.contains(document.activeElement))){event.preventDefault();first.focus()}
    };
    window.addEventListener('keydown',key);return()=>{window.removeEventListener('keydown',key);if(before?.isConnected)before.focus()};
  },[onClose]);
  const playable=original?.embedUrl ? original : entertainmentPlayable(item);
  // Saving a title is useful even when its source is temporarily unavailable.
  const saveItem:DiscoverItem=original || playable || {id:item.id,kind:'video',format:'video',title:item.title,creator:item.subtitle,thumbnailUrl:item.backdropUrl||item.posterUrl,durationLabel:item.kind,viewCount:'',embedUrl:'',watchUrl:''};
  const label=item.kind==='film'?'Movie':item.kind==='series'?'Series':'Anime';
  return <><div aria-hidden={!!related} className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/85 sm:items-center sm:p-6" onClick={()=>{if(!isExpanded)onClose()}}>
    <div ref={panelRef} role="dialog" aria-modal="true" aria-label={`Details: ${item.title}`} className="relative my-auto w-full max-w-2xl overflow-hidden rounded-t-2xl border border-white/10 bg-zinc-950 shadow-2xl sm:rounded-2xl" onClick={e=>e.stopPropagation()}>
      <div className="relative h-52 bg-zinc-900 sm:h-72">{(item.backdropUrl||item.posterUrl)&&<img src={item.backdropUrl||item.posterUrl} alt="" className="h-full w-full object-cover"/>}<div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/30 to-black/30"/><button ref={closeRef} type="button" onClick={onClose} aria-label="Close title details" className="absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full bg-black/80 text-lg text-white">✕</button><div className="absolute bottom-0 left-0 right-0 px-5 pb-3"><p className="text-xs font-bold uppercase tracking-widest text-red-400">{label}</p><h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">{item.title}</h2></div></div>
      <div className="space-y-4 px-5 pb-6 pt-2 text-sm text-zinc-300"><p>{[item.subtitle,(item.year||extra?.year)?String(item.year||extra?.year):'',(item.score||extra?.score)?`Audience score ${item.score||extra?.score}`:'',extra?.runtime?`${extra.runtime} min`:''].filter(Boolean).join(' · ')}</p>{extra?.genres?.length? <p className="text-xs text-zinc-400">{extra.genres.join(' · ')}</p>:null}{(extra?.overview||item.overview)&&<p className="leading-relaxed text-zinc-300">{extra?.overview||item.overview}</p>}{metadataState==='loading'&&!item.overview&&<p role="status" className="text-zinc-500">Loading title details…</p>}{metadataState==='error'&&<p role="status" className="text-zinc-400">More details are unavailable. <button type="button" onClick={()=>setRetry(n=>n+1)} className="underline">Try again</button></p>}{metadataState==='idle'&&!extra?.overview&&!item.overview&&<p className="text-zinc-500">More description is not available for this title.</p>}{extra?.cast?.length?<p className="text-xs leading-relaxed text-zinc-400"><span className="font-semibold text-zinc-300">Cast: </span>{extra.cast.join(', ')}</p>:null}{item.id.startsWith('tmdb-')&&<p className="text-[11px] text-zinc-500">Metadata from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB.</p>}{item.id.startsWith('anilist-')&&<p className="text-[11px] text-zinc-500">Anime metadata from AniList.</p>}
        <p className="text-xs text-zinc-400">{isSeries?'Choose an episode here or in the player when available. ':''}Playback is provided by a third party and availability may vary.</p>
        {!playable&&<p role="status" className="text-amber-300">No playback source is currently listed for this title. You can save it and search Hub again later.</p>}
        <div className="flex flex-wrap gap-2">{playable&&<button type="button" onClick={()=>{if(isSeries){try{saveEpisodeSelection(activeProfile.id,item.id,selection);setEpisodeSaveError(false)}catch{setEpisodeSaveError(true);return}}startedHere.current=true;playItem(playable,queue)}} className="rounded bg-white px-5 py-2.5 font-bold text-black">▶ Play {label}</button>}<SaveButton item={saveItem} variant="pill" className="min-h-10 px-4"/></div>
      </div>
      {episodeSaveError&&playable&&<div role="alert" className="px-5 pb-4 text-sm text-amber-300">The selected episode could not be saved on this device. <button type="button" onClick={()=>{startedHere.current=true;playItem(playable,queue)}} className="underline">Open the player to choose an episode instead</button>.</div>}
      {isSeries&&<SeriesEpisodes id={item.id.replace(/^tmdb-(?:tv|anime)-/,'')} season={selection.season} episode={selection.episode} onSeason={season=>setSelection({season,episode:1})} onEpisode={episode=>setSelection(old=>({...old,episode}))}/>}
      {depth<2&&Array.isArray(extra?.recommendations)&&extra.recommendations.length>0&&<section aria-label="Related titles" className="border-t border-white/10 px-4 py-5 md:px-7"><h3 className="text-xl font-bold text-white">Related titles</h3><p className="mt-1 text-xs text-zinc-400">Suggestions from TMDB. Playback availability is not verified.</p><div className="mt-4 flex gap-3 overflow-x-auto pb-3">{extra.recommendations.map(rec=><button key={rec.id} type="button" aria-label={`Details: ${rec.title}`} onClick={()=>setRelated(rec)} className="w-36 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-zinc-900 text-left hover:border-white/40">{rec.posterUrl?<img src={rec.posterUrl} alt="" loading="lazy" className="aspect-[2/3] w-full object-cover"/>:<div className="aspect-[2/3] bg-zinc-800"/>}<span className="block p-2"><span className="block line-clamp-2 text-sm font-semibold">{rec.title}</span>{rec.year&&<span className="mt-1 block text-xs text-zinc-400">{rec.year}</span>}</span></button>)}</div></section>}
    </div>
  </div>{related&&<EntertainmentDetails item={related} queue={(extra?.recommendations||[]).map(entertainmentPlayable).filter((x):x is DiscoverItem=>!!x)} onClose={closeRelated} depth={depth+1}/>}</>;
}
