"use client";
import React,{useEffect,useMemo,useState} from 'react';
import {SourceControls,useSources} from '@/components/SourceControls';
import {YouTubeExplore} from '@/components/YouTubeExplore';
import {useGlobalPlayer} from '@/components/GlobalPlayerContext';
import type {DiscoverItem} from '@/app/api/discover/route';

type Channel={id:string;title:string;logo:string;categories:string[];url:string};
const countries=[['ug','Uganda'],['ke','Kenya'],['tz','Tanzania'],['rw','Rwanda'],['za','South Africa'],['ng','Nigeria'],['gh','Ghana'],['world','Worldwide'],['gb','United Kingdom'],['us','United States'],['ca','Canada'],['in','India'],['fr','France'],['de','Germany'],['es','Spain'],['br','Brazil'],['jp','Japan'],['au','Australia'],['ae','United Arab Emirates']];
const categories=[['all','All categories'],['news','News'],['sports','Sports'],['movies','Movies'],['series','Series'],['entertainment','Entertainment'],['music','Music'],['kids','Kids'],['documentary','Documentary'],['general','General'],['education','Education'],['culture','Culture'],['religious','Religious'],['business','Business'],['travel','Travel'],['comedy','Comedy'],['science','Science'],['animation','Animation']];
export default function LiveTvPage({sportsOnly=false}:{sportsOnly?:boolean}){
 const {enabled,toggle,ready}=useSources(sportsOnly?'sports-live':'live-tv');
 const {playItem}=useGlobalPlayer();const [country,setCountry]=useState('world'),[category,setCategory]=useState(sportsOnly?'sports':'all'),[search,setSearch]=useState(''),[items,setItems]=useState<Channel[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[limit,setLimit]=useState(96);
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError('');setLimit(96);fetch(`/api/live-tv?country=${country}&category=${category}`,{signal:controller.signal}).then(async r=>{const d=await r.json();if(!r.ok)throw Error(d.error);setItems(d.items||[])}).catch(e=>{if(e.name!=='AbortError'){setItems([]);setError('Live TV listings could not be loaded. Please try again.')}}).finally(()=>{if(!controller.signal.aborted)setLoading(false)});return()=>controller.abort()},[country,category]);
 const results=useMemo(()=>items.filter(x=>`${x.title} ${x.categories.join(' ')}`.toLowerCase().includes(search.trim().toLowerCase())),[items,search]);
 const visible=results.slice(0,limit);
 const grouped=useMemo(()=>{const m=new Map<string,Channel[]>();for(const ch of visible){const g=ch.categories[0]||'General';const list=m.get(g)||[];list.push(ch);m.set(g,list)}return [...m.entries()].sort((a,b)=>a[0].localeCompare(b[0]))},[visible]);
 const open=(ch:Channel)=>{const item:DiscoverItem={id:ch.id,kind:'video',format:'video',title:ch.title,creator:ch.categories.join(' · '),thumbnailUrl:ch.logo,durationLabel:'Live TV',viewCount:'',embedUrl:ch.url,watchUrl:ch.url};playItem(item)};
 return <main className="min-h-screen bg-[#0b0b0f] px-4 md:px-10 pt-32 pb-16 text-white max-w-[1600px] mx-auto">
  <div><p className="text-xs font-bold uppercase tracking-[.2em] text-red-400">Hub · Live TV</p><h1 className="mt-2 text-3xl md:text-4xl font-extrabold">{sportsOnly ? "Live sports channels" : "Live channels"}</h1><p className="mt-3 text-sm text-zinc-400">{sportsOnly ? 'Watch sport from around the world.' : 'Explore channels from around the world.'}</p></div>
  <SourceControls enabled={enabled} toggle={toggle} label="Live channels"/>
  {ready&&enabled.youtube&&<YouTubeExplore identity={sportsOnly?'youtube-sports':'youtube-live-tv'} topic={sportsOnly?'sports':'live television'} presets={sportsOnly?['Football','Basketball','Tennis','Wrestling','Highlights','Interviews']:['News','Documentary','Music','Entertainment','Sports']}/>}
  {ready&&enabled.featured&&<>
  <details className="mt-7 rounded-lg border border-white/10 bg-[#15151c] px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Channel filters {country!=='world'||(category!=='all'&&!sportsOnly)||search?'· Active':''} ▾</summary><div className="mt-3 flex flex-wrap gap-3">
   <label className="text-xs text-zinc-400">Country<br/><select aria-label="Country" value={country} onChange={e=>setCountry(e.target.value)} className="mt-1 rounded bg-zinc-800 px-3 py-2 text-sm text-white">{countries.map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label>
   {!sportsOnly && <label className="text-xs text-zinc-400">Category<br/><select aria-label="Category" value={category} onChange={e=>setCategory(e.target.value)} className="mt-1 rounded bg-zinc-800 px-3 py-2 text-sm text-white">{categories.map(([id,n])=><option key={id} value={id}>{n}</option>)}</select></label>}
   <label className="min-w-[200px] grow text-xs text-zinc-400">Search channels<br/><input value={search} onChange={e=>{setSearch(e.target.value);setLimit(96)}} placeholder="Channel or category" className="mt-1 w-full rounded bg-zinc-800 px-3 py-2 text-sm text-white"/></label>
  </div><button onClick={()=>{setCountry('world');setCategory(sportsOnly?'sports':'all');setSearch('')}} className="mt-3 text-xs underline text-zinc-400">Clear channel filters</button></details>
  <p className="mt-4 text-xs text-zinc-500">{loading?'Loading channels…':`${results.length} channels · displaying ${visible.length}`}</p>
  {error && <p role="alert" className="mt-6 text-amber-300">{error}</p>}
  {!loading&&!error&&!results.length && <p className="mt-8 text-zinc-400">No channels found. Try another country or category.</p>}
  {!loading && grouped.map(([group,channels])=><section key={group} className="mt-8"><h2 className="text-lg font-bold">{group}</h2><div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">{channels.map(ch=><button key={ch.id} onClick={()=>open(ch)} className="group rounded-xl border border-white/10 bg-gradient-to-br from-[#242630] to-[#101117] text-left p-3 transition hover:border-white/40 hover:scale-[1.02]"><div className="flex h-24 items-center justify-center rounded bg-white/[.04]">{ch.logo?<img src={ch.logo} alt="" loading="lazy" referrerPolicy="no-referrer" className="max-h-20 max-w-full object-contain"/>:<span className="text-3xl" aria-hidden="true">📺</span>}</div><p className="mt-3 line-clamp-2 text-sm font-semibold">{ch.title}</p><p className="mt-1 truncate text-xs text-zinc-500"><span className="text-red-400">● LIVE</span> · {ch.categories.join(' · ')}</p></button>)}</div></section>)}
  {!loading && visible.length<results.length && <button onClick={()=>setLimit(n=>n+96)} className="mt-8 rounded border border-white/20 px-5 py-2 text-sm font-bold hover:bg-white/10">Show more channels</button>}
 </>}
 </main>
}
