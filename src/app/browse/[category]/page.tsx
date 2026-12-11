"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {ORIGIN_COUNTRIES,ORIGINAL_LANGUAGES,isDiscoveryGenre} from "@/lib/contentFilters";
import {readBrowseSnapshot,saveBrowseSnapshot,clearBrowseSnapshot,type BrowseSnapshot} from "@/lib/browseReturn";
import { getCategory } from "@/lib/categories";
import type { DiscoverItem } from "@/app/api/discover/route";
import type { EntertainmentItem } from "@/app/api/entertainment/route";
import {useHub} from "@/lib/store";
import {readTaste} from "@/lib/taste";
import { EntertainmentDetails } from "@/components/EntertainmentDetails";
import { useGlobalPlayer } from "@/components/GlobalPlayerContext";
import {SourceControls,useSources} from "@/components/SourceControls";
import { YouTubeExplore } from "@/components/YouTubeExplore";

const CATEGORY_OPTIONS: Record<string, string[]> = {
  music: ["Trending", "Afrobeats", "Amapiano", "Hip-Hop", "R&B / Soul", "Lo-Fi", "Gospel"],
  mixes: ["Trending", "Afrobeats Mix", "Amapiano Mix", "Hip-Hop Mix", "Chill / Lo-Fi", "House / Techno"],
  podcasts: ["Trending", "Tech & AI", "Comedy", "Business", "Music Culture", "Sports"],
  playlists: ["Trending", "Afrobeats", "Amapiano", "Hip-Hop", "Chill", "Workout", "Party"],
  films: ["Trending", "Action", "Sci-Fi", "Thriller", "Comedy", "African Cinema", "Animation"],
  series: ["Trending", "Crime & Mystery", "Drama", "Sci-Fi", "Comedy", "Docuseries"],
  anime: ["Trending", "Action", "Fantasy", "Romance", "Sci-Fi", "Slice of Life"],
  "new-popular": ["Trending", "Music", "Mixes", "Films", "Series", "Anime"],
};

function playableEntertainment(item: EntertainmentItem): DiscoverItem | null {
  if (!item.trailerEmbedUrl) return null;
  return {id:item.id, kind:"video", format:"video", title:item.title, creator:item.subtitle,
    thumbnailUrl:item.backdropUrl || item.posterUrl, durationLabel:item.score || "Video",
    viewCount:"", embedUrl:item.trailerEmbedUrl, watchUrl:item.trailerEmbedUrl};
}

export default function BrowseCategoryPage() {
  const params=useParams<{category:string}>();const {activeProfile,hydrated}=useHub();const category=params?.category||'';
  if(!hydrated)return <div className="min-h-screen bg-[#0b0b0f] pt-28 px-4 text-sm text-zinc-400">Loading profile…</div>;
  return <BrowseCategoryContent key={`${activeProfile.id}:${category}`} category={category}/>;
}
function BrowseCategoryContent({category}:{category:string}) {
  const config = getCategory(category);
  const { playItem } = useGlobalPlayer();
  const {activeProfile}=useHub();
  const [restored]=useState(()=>['films','series'].includes(category)?readBrowseSnapshot(activeProfile.id,category):null);
  const restoredKey=restored?JSON.stringify([category,restored.filter,restored.year,restored.origin,restored.language,activeProfile.id,0]):'';
  const cachedKey=useRef(restoredKey);

  const [details,setDetails]=useState<EntertainmentItem|null>(null);
  const closeDetails=useCallback(()=>setDetails(null),[]);
  useEffect(()=>setDetails(null),[activeProfile.id,category]);
  const [discoverItems, setDiscoverItems] = useState<DiscoverItem[]>([]);
  const [entertainmentItems, setEntertainmentItems] = useState<EntertainmentItem[]>(()=>restored?.items||[]);
  const [catalogState,setCatalogState]=useState<{key:string;status:'loading'|'success'|'error';note:string}>(()=>restored?{key:restoredKey,status:'success',note:restored.note}:{key:'',status:'loading',note:''});
  const [videoState,setVideoState]=useState<{key:string;status:'loading'|'success'|'error'}>({key:'',status:'loading'});
  const [catalogRetry,setCatalogRetry]=useState(0);
  const [videoRetry,setVideoRetry]=useState(0);
  const [pageState,setPageState]=useState<{key:string;page:number;hasMore:boolean;loading:boolean;error:boolean;limitReached:boolean}>(()=>restored?{key:restoredKey,page:restored.page,hasMore:restored.hasMore,loading:false,error:false,limitReached:restored.limitReached}:{key:'',page:1,hasMore:false,loading:false,error:false,limitReached:false});
  const pageRequest=useRef<AbortController|null>(null);
  const [tunedGenre, setTunedGenre] = useState<string | null>(null);
  const [useMyVibe, setUseMyVibe] = useState(true);
  const [customFilter, setCustomFilter] = useState(()=>restored?.filter||"");
  const [releaseYear, setReleaseYear] = useState(()=>restored?.year||"");
  const [origin,setOrigin]=useState(()=>restored?.origin||"");const [originalLanguage,setOriginalLanguage]=useState(()=>restored?.language||"");
  const setTopic=(value:string)=>{setCustomFilter(value);if((category==='films'||category==='series')&&!isDiscoveryGenre(category,value.trim())){setOrigin('');setOriginalLanguage('')}};
  const [ytSeed,setYtSeed]=useState("");
  useEffect(()=>{setYtSeed("");if(activeProfile.isKids||!["music","mixes","podcasts","playlists"].includes(category))return;const c=new AbortController();fetch("/api/youtube/library",{cache:"no-store",signal:c.signal,headers:{"x-hub-profile":activeProfile.id}}).then(r=>r.ok?r.json():null).then(data=>{if(c.signal.aborted||!data)return;const names=[...(data.subscriptions?.items||[]).map((x:{snippet?:{title?:string}})=>x.snippet?.title),...(data.likes?.items||[]).map((x:{snippet?:{channelTitle?:string}})=>x.snippet?.channelTitle)];const name=names.find((x:unknown)=>typeof x==="string"&&x.trim().length>1&&x.length<70);setYtSeed(name||"")}).catch(()=>{});return()=>c.abort()},[activeProfile.id,activeProfile.isKids,category]);
  const [tasteVersion, setTasteVersion] = useState(0);
  const [debouncedFilter,setDebouncedFilter]=useState(()=>restored?.filter||"");
  useEffect(()=>{const timer=setTimeout(()=>setDebouncedFilter(customFilter),300);return()=>clearTimeout(timer)},[customFilter]);
  const {enabled,toggle,ready}=useSources(`browse-${category}`);
  useEffect(()=>{const refresh=()=>setTasteVersion(v=>v+1);window.addEventListener("hub:taste-changed",refresh);return()=>window.removeEventListener("hub:taste-changed",refresh)},[]);

  const isMusic=["music","mixes","podcasts","playlists"].includes(category);
  const catalogKey=JSON.stringify([category,debouncedFilter,releaseYear,origin,originalLanguage,activeProfile.id,catalogRetry]);
  const geoWaiting=!!(origin||originalLanguage)&&customFilter.trim()!==debouncedFilter.trim();
  const paginated=category==='films'||category==='series';
  const featuredUrl=(page?:number)=>{
    const kind=category==='anime'?'anime':category==='films'?'films':'series';
    const year=paginated&&releaseYear?`&year=${encodeURIComponent(releaseYear)}`:'';
    const allowed=paginated&&isDiscoveryGenre(category,debouncedFilter.trim());
    const geo=allowed?`${origin?`&origin=${encodeURIComponent(origin)}`:''}${originalLanguage?`&originalLanguage=${encodeURIComponent(originalLanguage)}`:''}`:'';
    return `/api/entertainment?category=${kind}&filter=${encodeURIComponent(debouncedFilter)}${year}${geo}${page?`&page=${page}`:''}`;
  };
  const videoKey=JSON.stringify([category,debouncedFilter,useMyVibe,tasteVersion,activeProfile.id,ytSeed,videoRetry]);
  useEffect(()=>{
    if(!config||isMusic)return;
    if(geoWaiting)return;
    if(cachedKey.current===catalogKey)return;
    cachedKey.current='';
    const controller=new AbortController();
    setCatalogState({key:catalogKey,status:'loading',note:''});setEntertainmentItems([]);
    pageRequest.current?.abort();pageRequest.current=null;
    setPageState({key:catalogKey,page:1,hasMore:false,loading:false,error:false,limitReached:false});
    fetch(featuredUrl(paginated?1:undefined),{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
      if(controller.signal.aborted)return;
      setEntertainmentItems(Array.isArray(data.items)?data.items:[]);
      setPageState({key:catalogKey,page:1,hasMore:data.hasMore===true,loading:false,error:false,limitReached:data.limitReached===true});
      setCatalogState({key:catalogKey,status:'success',note:typeof data.note==='string'?data.note:''});
    }).catch(()=>{if(!controller.signal.aborted)setCatalogState({key:catalogKey,status:'error',note:''})});
    return()=>{controller.abort();pageRequest.current?.abort();pageRequest.current=null};
  },[config,isMusic,category,debouncedFilter,releaseYear,origin,originalLanguage,catalogKey,geoWaiting]);
  useEffect(()=>{
    if(!config)return;
    const controller=new AbortController();
    setVideoState({key:videoKey,status:'loading'});setDiscoverItems([]);
    const saved=readTaste(activeProfile.id),activeGenre=saved?.genres?.[0]||'';
    setTunedGenre(activeGenre||null);
    const query=debouncedFilter.trim()?`${debouncedFilter.trim()} ${config.query}`:
      useMyVibe&&(activeGenre||ytSeed)&&isMusic?`${ytSeed} ${activeGenre} ${saved?.artists?.slice(0,1).join(' ')||''} ${config.query}`:config.query;
    fetch(`/api/discover?q=${encodeURIComponent(query)}&format=${config.format}${isMusic?'&private=1':''}`,{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
      if(controller.signal.aborted)return;
      setDiscoverItems(Array.isArray(data.items)?data.items:[]);setVideoState({key:videoKey,status:'success'});
    }).catch(()=>{if(!controller.signal.aborted)setVideoState({key:videoKey,status:'error'})});
    return()=>controller.abort();
  },[config,isMusic,category,debouncedFilter,useMyVibe,tasteVersion,activeProfile.id,ytSeed,videoKey]);
  const catalogStatus=!geoWaiting&&catalogState.key===catalogKey?catalogState.status:'loading';
  const videoStatus=videoState.key===videoKey?videoState.status:'loading';
  // Capture only a settled title grid; do not persist personal query text to disk.
  const snapshotRef=useRef<Omit<BrowseSnapshot,'savedAt'>|null>(null);
  const scrollRef=useRef(restored?.scrollY||0);
  if(paginated&&catalogStatus==='success'&&pageState.key===catalogKey&&!geoWaiting&&customFilter.trim()===debouncedFilter.trim())snapshotRef.current={profile:activeProfile.id,category,filter:debouncedFilter,year:releaseYear,origin,language:originalLanguage,items:entertainmentItems,page:pageState.page,hasMore:pageState.hasMore,limitReached:pageState.limitReached,note:catalogState.note,scrollY:scrollRef.current};
  else snapshotRef.current=null;
  useEffect(()=>{if(paginated&&!snapshotRef.current)clearBrowseSnapshot(activeProfile.id,category)},[paginated,activeProfile.id,category,catalogKey,catalogStatus,geoWaiting,customFilter,debouncedFilter,pageState.key]);
  useEffect(()=>{
    const path=`/browse/${category}`;let leaving=false,leaveTimer=0;
    const recordScroll=()=>{if(!leaving&&location.pathname===path)scrollRef.current=window.scrollY};
    const captureNavigation=(event:MouseEvent)=>{const target=event.target instanceof Element?event.target.closest('a[href]'):null;if(!(target instanceof HTMLAnchorElement)||target.target==='_blank'||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;try{const destination=new URL(target.href);if(destination.origin===location.origin&&(destination.pathname!==location.pathname||destination.search!==location.search)){scrollRef.current=window.scrollY;leaving=true;clearTimeout(leaveTimer);leaveTimer=window.setTimeout(()=>{if(location.pathname===path){leaving=false;recordScroll()}},2000)}}catch{/* Ignore malformed links. */}};
    window.addEventListener('scroll',recordScroll,{passive:true});document.addEventListener('click',captureNavigation,true);
    let stopRestore=()=>{};
    if(restored){
      let active=true,frame=0,timer=0;let observer:ResizeObserver|null=null;
      const cancel=()=>{active=false;cancelAnimationFrame(frame);clearTimeout(timer);observer?.disconnect();window.removeEventListener('wheel',cancel);window.removeEventListener('touchstart',cancel);window.removeEventListener('keydown',cancel)};
      const attempt=(force=false)=>{if(!active)return;const max=Math.max(document.body.scrollHeight,document.documentElement.scrollHeight)-window.innerHeight;if(force||max>=restored.scrollY){window.scrollTo({top:restored.scrollY,behavior:'instant'});scrollRef.current=window.scrollY;cancel()}};
      if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(()=>attempt());observer.observe(document.body)}
      window.addEventListener('wheel',cancel,{passive:true});window.addEventListener('touchstart',cancel,{passive:true});window.addEventListener('keydown',cancel);
      frame=requestAnimationFrame(()=>attempt());timer=window.setTimeout(()=>attempt(true),4000);stopRestore=cancel;
    }
    return()=>{stopRestore();clearTimeout(leaveTimer);window.removeEventListener('scroll',recordScroll);document.removeEventListener('click',captureNavigation,true);if(snapshotRef.current)saveBrowseSnapshot({...snapshotRef.current,scrollY:scrollRef.current})};
  },[activeProfile.id,category,restored]);

  const loadMore=()=>{
    if(!paginated||geoWaiting||customFilter.trim()!==debouncedFilter.trim()||pageState.key!==catalogKey||!pageState.hasMore||pageRequest.current)return;
    const controller=new AbortController(),next=pageState.page+1;pageRequest.current=controller;
    setPageState(old=>({...old,loading:true,error:false}));
    fetch(featuredUrl(next),{signal:controller.signal}).then(async r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
      if(controller.signal.aborted)return;
      if(!Array.isArray(data.items)||data.page!==next)throw Error('Invalid page');
      setEntertainmentItems(old=>{const ids=new Set(old.map(x=>x.id));const added=(data.items as EntertainmentItem[]).filter(x=>{if(!x||typeof x.id!=='string'||ids.has(x.id))return false;ids.add(x.id);return true});return [...old,...added]});
      setPageState({key:catalogKey,page:next,hasMore:data.hasMore===true,loading:false,error:false,limitReached:data.limitReached===true});
    }).catch(()=>{if(!controller.signal.aborted)setPageState(old=>({...old,loading:false,error:true}))}).finally(()=>{if(pageRequest.current===controller)pageRequest.current=null});
  };

  if (!config) {
    return (
      <div className="min-h-screen bg-[#0b0b0f] pt-28 pb-16 px-4 text-center">
        <h1 className="text-3xl font-extrabold text-white">404 — Category Not Found</h1>
        <p className="mt-2 text-sm text-zinc-400">
          That category doesn&apos;t exist on Hub.
        </p>
        <Link
          href="/browse"
          className="mt-6 inline-block rounded-md bg-[#e50914] px-5 py-2.5 text-xs font-bold text-white"
        >
          Browse All Categories
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0b0b0f] pt-32 pb-16 px-4 md:px-10 mx-auto max-w-[1600px]">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-white">{config.title}</h1>
          <p className="mt-1 text-xs md:text-sm text-zinc-400">{config.description}</p>
        </div>
        <details className="w-full rounded-lg bg-zinc-900/70 px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Featured filters {customFilter ? `· ${customFilter}` : ""}{releaseYear ? ` · ${releaseYear}` : ""}{origin ? ` · ${ORIGIN_COUNTRIES.find(x=>x[0]===origin)?.[1]}` : ""}{originalLanguage ? ` · ${ORIGINAL_LANGUAGES.find(x=>x[0]===originalLanguage)?.[1]}` : ""} ▾</summary><div className="mt-3 flex flex-wrap items-center gap-2">
          {(tunedGenre || ytSeed) && ["music","mixes","podcasts","playlists"].includes(category) && (
            <button
              type="button"
              onClick={() => setUseMyVibe((v) => !v)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                useMyVibe
                  ? "bg-white text-black"
                  : "border border-white/15 bg-white/5 text-zinc-300 hover:bg-white/15"
              }`}
            >
              {useMyVibe ? `Personalized${ytSeed ? ` · ${ytSeed}` : tunedGenre ? ` · ${tunedGenre}` : ""} ✓` : "Use personalized picks"}
            </button>
          )}
          {["music","mixes","podcasts","playlists"].includes(category) && <button onClick={()=>window.dispatchEvent(new Event("hub:edit-taste"))} className="rounded-full border border-white/15 px-3 py-1.5 text-xs text-zinc-300">Edit music taste</button>}
          <input
            type="text"
            value={customFilter}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Filter (e.g. 90s, Uganda, Lo-Fi)..."
            className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-white focus:outline-none"
          />
          {(category === "films" || category === "series") && <label className="flex items-center gap-2 text-xs text-zinc-300">{category === "films" ? "Release year" : "First aired"}<select aria-label={category === "films" ? "Release year" : "First aired year"} value={releaseYear} onChange={e=>setReleaseYear(e.target.value)} className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs text-white"><option value="">Any year</option>{Array.from({length:new Date().getFullYear()+3-1888},(_,i)=>new Date().getFullYear()+2-i).map(year=><option key={year} value={year}>{year}</option>)}</select></label>}
          {(category==='films'||category==='series')&&<><label className="flex items-center gap-2 text-xs text-zinc-300">Origin country<select aria-label="Origin country" disabled={!isDiscoveryGenre(category,customFilter.trim())} value={origin} onChange={e=>setOrigin(e.target.value)} className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs text-white disabled:opacity-40"><option value="">Any country</option>{ORIGIN_COUNTRIES.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label><label className="flex items-center gap-2 text-xs text-zinc-300">Original language<select aria-label="Original language" disabled={!isDiscoveryGenre(category,customFilter.trim())} value={originalLanguage} onChange={e=>setOriginalLanguage(e.target.value)} className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs text-white disabled:opacity-40"><option value="">Any language</option>{ORIGINAL_LANGUAGES.map(([code,name])=><option key={code} value={code}>{name}</option>)}</select></label></>}
        </div>{(category === "films" || category === "series") && <><p className="mt-2 text-xs text-zinc-400">Year, country of origin and original language apply to featured {category === "films" ? "films" : "series"}, not YouTube results. They do not indicate where a title is available or which audio tracks it has.</p>{!isDiscoveryGenre(category,customFilter.trim())&&<p className="mt-2 text-xs text-amber-300">Country and language work with a supported genre or Trending, not a text search. Clear the text or choose a genre to use them.</p>}<div role="group" aria-label="Origin shortcuts" className="mt-3 flex flex-wrap gap-2">{(['KR','IN','TR','NG','UG'] as const).map(code=><button type="button" key={code} aria-pressed={origin===code} onClick={()=>{if(!isDiscoveryGenre(category,customFilter.trim()))setCustomFilter('');setOrigin(origin===code?'':code)}} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${origin===code?'bg-white text-black':'bg-white/10 text-zinc-300'}`}>{ORIGIN_COUNTRIES.find(x=>x[0]===code)?.[1]}</button>)}</div></>}{(customFilter||releaseYear||origin||originalLanguage)&&<button onClick={()=>{setCustomFilter("");setReleaseYear("");setOrigin("");setOriginalLanguage("")}} className="mt-2 text-xs underline text-zinc-400">Clear filters</button>}</details>
      </div>

      <SourceControls enabled={enabled} toggle={toggle} label="Featured" />
      {ready&&enabled.youtube&&<YouTubeExplore key={category} identity={category==='films'?'youtube-film':category==='series'?'youtube-series':category==='anime'?'youtube-anime':category} topic={category==='films'?'movies':category==='series'?'television series':category==='anime'?'anime':category==='mixes'?'dj mixes':category==='playlists'?'music playlist':category==='podcasts'?'podcasts':'music'} presets={CATEGORY_OPTIONS[category]?.filter(x=>x!=="Trending")||[]}/>}
      {ready&&enabled.featured&&<>
      {/* Netflix-style Sub-Category Option Pills */}
      {CATEGORY_OPTIONS[config.slug] && (
        <div className="mt-7 mb-3 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="group" aria-label="Featured topics">
          {CATEGORY_OPTIONS[config.slug].map((opt) => {
            const active =
              (opt === "Trending" && !customFilter) ||
              customFilter.toLowerCase() === opt.toLowerCase();
            return (
              <button
                key={opt}
                type="button"
                onClick={() => setTopic(opt === "Trending" ? "" : opt)}
                aria-pressed={active}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-white text-black"
                    : "border border-white/15 bg-[#14141a] text-zinc-300 hover:border-white/40"
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}

      <div className="space-y-10 mt-6">
          {videoStatus==='error'&&(isMusic||catalogStatus==='error')&&<p role="status" className="text-sm text-zinc-400">Featured results could not load.</p>}
          {videoStatus==='success'&&(isMusic||catalogStatus==='success')&&!discoverItems.length&&!entertainmentItems.length&&<p role="status" className="text-sm text-zinc-400">No featured results are available for this selection.</p>}
          {!isMusic&&<section aria-label="Featured title status">{catalogStatus==='loading'?<p role="status" className="text-sm text-zinc-400">Loading titles…</p>:catalogStatus==='error'?<div role="status" className="flex items-center gap-3 text-sm text-amber-300"><span>Featured titles are unavailable.</span><button type="button" onClick={()=>setCatalogRetry(x=>x+1)} className="rounded bg-white/10 px-3 py-2 text-white">Retry titles</button></div>:<>{catalogState.note&&<p role="status" className="text-sm text-zinc-400">{catalogState.note}</p>}{!entertainmentItems.length&&<p className="text-sm text-zinc-400">No featured titles for this selection. Try another topic or clear the filter.</p>}</>}</section>}
          {catalogStatus==='success'&&entertainmentItems.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-white mb-3">
                {customFilter ? `${customFilter} · ` : ""}{category === "films" ? "Films" : category === "series" ? "Series" : category === "anime" ? "Anime" : "Series"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {entertainmentItems.map((item) => (
                  <div key={item.id} className="group text-left rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] transition hover:border-[#686c82]">
                  <button type="button" disabled={!item.trailerEmbedUrl} aria-label={`Play ${item.title}`} className="block w-full text-left disabled:opacity-60" onClick={() => {
                      const selected = playableEntertainment(item);
                      if (selected) {
                        const queue = entertainmentItems.map(playableEntertainment).filter((value): value is DiscoverItem => value !== null);
                        playItem(selected, queue);
                      }
                    }}
                  >
                    <div className="relative aspect-[2/3] w-full bg-zinc-900">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {item.posterUrl && <img
                        src={item.posterUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />}
                      {item.releaseDate && item.releaseDate > new Date().toISOString().slice(0,10) && <span className="absolute top-2 left-2 rounded bg-red-700 px-1.5 py-0.5 text-[10px] font-bold text-white">UPCOMING</span>}
                      {item.score && (
                        <span className="absolute top-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-green-400">
                          {item.score}
                        </span>
                      )}
                    </div>
                    <div className="p-2.5">
                      <p className="truncate text-xs font-bold text-white">{item.title}</p>
                      <p className="truncate text-[11px] text-zinc-400">{item.subtitle}{item.year ? ` · ${item.year}` : ""}</p>
                    </div></button><div className="px-2.5 pb-2.5"><button type="button" aria-label={`Details: ${item.title}`} onClick={()=>setDetails(item)} className="rounded bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20">Details</button></div>
                  </div>
                ))}
              </div>
              {paginated&&pageState.key===catalogKey&&<div className="mt-5 flex flex-wrap items-center gap-3"><span className="text-xs text-zinc-400">{entertainmentItems.length} titles loaded</span>{pageState.hasMore&&<button type="button" onClick={loadMore} disabled={pageState.loading||geoWaiting||customFilter.trim()!==debouncedFilter.trim()} className="rounded bg-white/10 px-4 py-2 text-sm font-semibold disabled:opacity-50">{pageState.loading?'Loading more…':pageState.error?'Retry more titles':'Load more titles'}</button>}{pageState.error&&<span role="status" className="text-xs text-amber-300">Could not load more titles. Your current results are still available.</span>}{pageState.limitReached&&<span className="text-xs text-zinc-400">Reached the 20-page browsing limit. Refine your filters for other results.</span>}</div>}
            </section>
          )}

          <section aria-label="Featured video status">{videoStatus==='loading'?<p role="status" className="text-sm text-zinc-400">Loading featured videos…</p>:videoStatus==='error'?<div role="status" className="flex items-center gap-3 text-sm text-amber-300"><span>Featured videos are unavailable.</span><button type="button" onClick={()=>setVideoRetry(x=>x+1)} className="rounded bg-white/10 px-3 py-2 text-white">Retry videos</button></div>:!discoverItems.length?<p className="text-sm text-zinc-400">No featured videos for this selection.</p>:null}</section>
          {videoStatus==='success'&&discoverItems.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-white mb-3">
                {category === "music"
                  ? "Trending Music & Videos"
                  : category === "podcasts"
                  ? "Podcasts & DJ Mixes"
                  : "Trailers & Streams"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                {discoverItems.map((item) => (
                  <div
                    key={`${item.kind}-${item.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => playItem(item, discoverItems)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        playItem(item, discoverItems);
                      }
                    }}
                    aria-label={`Play ${item.title}`}
                    className="group relative text-left rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] transition hover:border-[#686c82] cursor-pointer"
                  >
                    <div className="relative aspect-video w-full bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.thumbnailUrl}
                        alt={item.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition group-hover:scale-105"
                      />
                      <span className="absolute top-2 left-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                        {item.format}
                      </span>
                      <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                        {item.durationLabel}
                      </span>
                    </div>
                    <div className="p-2.5">
                      <p className="line-clamp-2 text-xs font-bold text-white">{item.title}</p>
                      <p className="truncate text-[11px] text-zinc-400 mt-0.5">{item.creator}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

      </>}
      {details&&<EntertainmentDetails item={details} queue={entertainmentItems.map(playableEntertainment).filter((value): value is DiscoverItem => value !== null)} onClose={closeDetails}/>}
    </div>
  );
}
