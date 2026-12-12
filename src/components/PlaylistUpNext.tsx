"use client";
import {useEffect,useRef,useState} from 'react';
type Track={id:string;title:string;artist:string};
function PlaylistRow({id,index,onPlay}:{id:string;index:number;onPlay:(i:number)=>void}){
 const ref=useRef<HTMLButtonElement>(null);const [track,setTrack]=useState<Track|null>(null),[load,setLoad]=useState(false);
 useEffect(()=>{const el=ref.current;if(!el)return;if(!('IntersectionObserver' in window)){setLoad(true);return}const obs=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){setLoad(true);obs.disconnect()}},{root:el.closest('[data-playlist-scroll]'),rootMargin:'150px'});obs.observe(el);return()=>obs.disconnect()},[]);
 useEffect(()=>{if(!load)return;const ctrl=new AbortController();fetch(`/api/youtube/track?video=${encodeURIComponent(id)}`,{signal:ctrl.signal}).then(r=>r.ok?r.json():null).then(d=>{if(!ctrl.signal.aborted&&d?.id===id)setTrack(d)}).catch(()=>{});return()=>ctrl.abort()},[id,load]);
 return <button ref={ref} type="button" onClick={()=>onPlay(index)} className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-white/10"><img alt="" src={`https://i.ytimg.com/vi/${id}/default.jpg`} className="h-12 w-20 rounded object-cover"/><span className="min-w-0"><span className="block truncate text-sm font-semibold">{track?.title||`Track ${index+1}`}</span><span className="block truncate text-xs text-zinc-400">{track?.artist||'YouTube'}</span></span></button>
}
export function PlaylistUpNext({ids,index,onPlay,shuffle,onShuffle}:{ids:string[];index:number;onPlay:(i:number)=>void;shuffle:boolean;onShuffle:()=>void}){
 const upcoming=ids.map((id,i)=>({id,i})).filter(x=>x.i>index);
 return <section aria-label="Up next" className="border-t border-white/10 px-4 py-4"><div className="flex items-center justify-between"><h4 className="font-bold text-white">Up next</h4><button type="button" role="switch" aria-label="Shuffle playlist" aria-checked={shuffle} onClick={onShuffle} className="rounded bg-zinc-800 px-3 py-2 text-xs font-semibold text-white">Shuffle {shuffle?'on':'off'}</button></div>{upcoming.length?<div data-playlist-scroll className="mt-2 max-h-72 overflow-y-auto" aria-label="Upcoming tracks">{upcoming.map(({id,i})=><PlaylistRow key={`${id}:${i}`} id={id} index={i} onPlay={onPlay}/>)}</div>:<p className="mt-3 text-sm text-zinc-400">No more tracks in this playlist.</p>}</section>
}
