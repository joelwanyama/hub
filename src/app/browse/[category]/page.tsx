"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {readBrowseSnapshot,saveBrowseSnapshot,clearBrowseSnapshot,type BrowseSnapshot} from "@/lib/browseReturn";
import { useParams } from "next/navigation";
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
  const params = useParams<{ category: string }>();
  const {activeProfile,hydrated}=useHub();const category=params?.category||"";
  if(!hydrated)return <div className="min-h-screen bg-[#0b0b0f] pt-28 px-4 text-sm text-zinc-400">Loading profile…</div>;
  return <BrowseCategoryContent key={`${activeProfile.id}:${category}`} category={category}/>;
}
function BrowseCategoryContent({category}:{category:string}) {
  const config = getCategory(category);
  const { playItem } = useGlobalPlayer();
  const {activeProfile}=useHub();
  const [restored]=useState(()=>['films','series'].includes(category)?readBrowseSnapshot(activeProfile.id,category):null);
  const restoredKey=restored?JSON.stringify([restored.filter,restored.year]):'';
  const cacheKey=useRef(restoredKey);
  const [loadedKey,setLoadedKey]=useState(restoredKey);

  const [details,setDetails]=useState<EntertainmentItem|null>(null);
  const closeDetails=useCallback(()=>setDetails(null),[]);
  useEffect(()=>setDetails(null),[activeProfile.id,category]);
  const [discoverItems, setDiscoverItems] = useState<DiscoverItem[]>([]);
  const [entertainmentItems, setEntertainmentItems] = useState<EntertainmentItem[]>(()=>restored?.items||[]);
  const [loading, setLoading] = useState(!restored);
  const [loadError, setLoadError] = useState(false);
  const [pageInfo,setPageInfo]=useState(()=>restored?{page:restored.page,hasMore:restored.hasMore,loading:false,error:false,limitReached:restored.limitReached}:{page:1,hasMore:false,loading:false,error:false,limitReached:false});
  const pageController=useRef<AbortController|null>(null);
  const pageContext=useRef(0);
  const [tunedGenre, setTunedGenre] = useState<string | null>(null);
  const [useMyVibe, setUseMyVibe] = useState(true);
  const [customFilter, setCustomFilter] = useState(()=>restored?.filter||"");
  const [releaseYear, setReleaseYear] = useState(()=>restored?.year||"");
  const [ytSeed,setYtSeed]=useState("");
  useEffect(()=>{setYtSeed("");if(activeProfile.isKids||!["music","mixes","podcasts","playlists"].includes(category))return;const c=new AbortController();fetch("/api/youtube/library",{cache:"no-store",signal:c.signal,headers:{"x-hub-profile":activeProfile.id}}).then(r=>r.ok?r.json():null).then(data=>{if(c.signal.aborted||!data)return;const names=[...(data.subscriptions?.items||[]).map((x:{snippet?:{title?:string}})=>x.snippet?.title),...(data.likes?.items||[]).map((x:{snippet?:{channelTitle?:string}})=>x.snippet?.channelTitle)];const name=names.find((x:unknown)=>typeof x==="string"&&x.trim().length>1&&x.length<70);setYtSeed(name||"")}).catch(()=>{});return()=>c.abort()},[activeProfile.id,activeProfile.isKids,category]);
  const [tasteVersion, setTasteVersion] = useState(0);
  const [debouncedFilter,setDebouncedFilter]=useState(()=>restored?.filter||"");
  useEffect(()=>{const timer=setTimeout(()=>setDebouncedFilter(customFilter),300);return()=>clearTimeout(timer)},[customFilter]);
  const {enabled,toggle,ready}=useSources(`browse-${category}`);
  const titleCategory=["films","series","anime"].includes(category);
  // This is a temporary view, not a persisted preference: returning to titles always starts clean.
  const [titleView,setTitleView]=useState<{context:string;view:'titles'|'youtube'}|null>(null);
  const sourceContext=`${activeProfile.id}:${category}`;
  const selectedView=titleView?.context===sourceContext?titleView.view:'titles';
  useEffect(()=>setTitleView(null),[sourceContext]);
  useEffect(()=>{const refresh=()=>setTasteVersion(v=>v+1);window.addEventListener("hub:taste-changed",refresh);return()=>window.removeEventListener("hub:taste-changed",refresh)},[]);

  useEffect(() => {
    if (titleCategory && selectedView === 'youtube') return;
    const nextKey=JSON.stringify([debouncedFilter,releaseYear]);
    if(cacheKey.current===nextKey)return;
    cacheKey.current='';
    if (!config) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    pageContext.current++;pageController.current?.abort();pageController.current=null;
    setPageInfo({page:1,hasMore:false,loading:false,error:false,limitReached:false});
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    setLoading(true);
    setLoadError(false);
    setEntertainmentItems([]);
    setDiscoverItems([]);

    let activeGenre = "";
    try {
      const saved = readTaste(activeProfile.id);
      setTunedGenre(null);
      if (saved) {
        const parsed = saved;
        if (Array.isArray(parsed.genres) && parsed.genres[0]) {
          activeGenre = parsed.genres[0];
          setTunedGenre(activeGenre);
        }
      }
    } catch {
      // ignore
    }

    const personalizedQuery = debouncedFilter.trim()
      ? `${debouncedFilter.trim()} ${config.query}`
      : useMyVibe && (activeGenre || ytSeed) && ["music","mixes","podcasts","playlists"].includes(category)
      ? `${ytSeed} ${activeGenre} ${readTaste(activeProfile.id)?.artists?.slice(0,1).join(" ") || ""} ${config.query}`
      : config.query;

    async function load() {
      const get = async (url:string) => {
        const response = await fetch(url,{signal:controller.signal});
        if (!response.ok) throw new Error("Featured request failed");
        return response.json();
      };
      try {
        const music = ["music","mixes","podcasts","playlists"].includes(config!.slug);
        const discoveryUrl = `/api/discover?q=${encodeURIComponent(personalizedQuery)}&format=${config!.format}${music ? "&private=1" : ""}`;
        if (music) {
          const data = await get(discoveryUrl);
          if (!cancelled) {setEntertainmentItems([]);setDiscoverItems(Array.isArray(data.items) ? data.items : []);}
        } else {
          const kind = config!.slug === "anime" ? "anime" : config!.slug === "films" ? "films" : "series";
          const year = (config!.slug === "films" || config!.slug === "series") && releaseYear ? `&year=${releaseYear}` : "";
          const entertainmentUrl = `/api/entertainment?category=${kind}&filter=${encodeURIComponent(debouncedFilter)}${year}${["films","series"].includes(config!.slug)?"&page=1":""}`;
          const catalog = await get(entertainmentUrl);
          if (!cancelled) {
            setEntertainmentItems(Array.isArray(catalog.items) ? catalog.items : []);
            setLoadedKey(nextKey);
            cacheKey.current=nextKey;
            setPageInfo({page:1,hasMore:catalog.hasMore===true,loading:false,error:false,limitReached:catalog.limitReached===true});
            setDiscoverItems([]);
          }
        }
      } catch {
        if (!cancelled) {setEntertainmentItems([]);setDiscoverItems([]);setLoadError(true);}
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
      controller.abort();
      pageController.current?.abort();pageController.current=null;
    };
  }, [config, useMyVibe, debouncedFilter, tasteVersion, activeProfile.id, ytSeed, releaseYear, category, titleCategory, selectedView]);

  // Keep only settled, profile-scoped title grids in short-lived memory.
  const snapshotRef=useRef<Omit<BrowseSnapshot,'savedAt'>|null>(null);
  const scrollRef=useRef(restored?.scrollY||0);
  if(['films','series'].includes(category)&&selectedView==='titles'&&!loading&&!loadError&&!pageInfo.loading&&loadedKey===JSON.stringify([debouncedFilter,releaseYear])&&customFilter.trim()===debouncedFilter.trim())snapshotRef.current={profile:activeProfile.id,category,filter:debouncedFilter,year:releaseYear,origin:'',language:'',items:entertainmentItems,page:pageInfo.page,hasMore:pageInfo.hasMore,limitReached:pageInfo.limitReached,note:'',scrollY:scrollRef.current};
  else if(selectedView==='titles')snapshotRef.current=null;
  useEffect(()=>{if(['films','series'].includes(category)&&selectedView==='titles'&&!snapshotRef.current)clearBrowseSnapshot(activeProfile.id,category)},[category,activeProfile.id,selectedView,loading,loadError,customFilter,debouncedFilter,releaseYear,pageInfo.loading]);
  useEffect(()=>{
    const path=`/browse/${category}`;let leaving=false,leaveTimer=0;
    const record=()=>{if(!leaving&&location.pathname===path)scrollRef.current=window.scrollY};
    const capture=(event:MouseEvent)=>{const a=event.target instanceof Element?event.target.closest('a[href]'):null;if(!(a instanceof HTMLAnchorElement)||a.target==='_blank'||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;try{const u=new URL(a.href);if(u.origin===location.origin&&(u.pathname!==location.pathname||u.search!==location.search)){scrollRef.current=window.scrollY;leaving=true;clearTimeout(leaveTimer);leaveTimer=window.setTimeout(()=>{if(location.pathname===path){leaving=false;record()}},2000)}}catch{}};
    window.addEventListener('scroll',record,{passive:true});document.addEventListener('click',capture,true);
    let stop=()=>{};if(restored){let active=true,frame=0,timer=0;let observer:ResizeObserver|null=null;const cancel=()=>{active=false;cancelAnimationFrame(frame);clearTimeout(timer);observer?.disconnect();window.removeEventListener('wheel',cancel);window.removeEventListener('touchstart',cancel);window.removeEventListener('keydown',cancel)};const attempt=(force=false)=>{if(!active)return;const max=Math.max(document.body.scrollHeight,document.documentElement.scrollHeight)-innerHeight;if(force||max>=restored.scrollY){window.scrollTo({top:restored.scrollY,behavior:'instant'});scrollRef.current=window.scrollY;cancel()}};if(typeof ResizeObserver!=='undefined'){observer=new ResizeObserver(()=>attempt());observer.observe(document.body)}window.addEventListener('wheel',cancel,{passive:true});window.addEventListener('touchstart',cancel,{passive:true});window.addEventListener('keydown',cancel);frame=requestAnimationFrame(()=>attempt());timer=window.setTimeout(()=>attempt(true),4000);stop=cancel}
    return()=>{stop();clearTimeout(leaveTimer);window.removeEventListener('scroll',record);document.removeEventListener('click',capture,true);if(snapshotRef.current)saveBrowseSnapshot({...snapshotRef.current,scrollY:scrollRef.current})};
  },[activeProfile.id,category,restored]);

  async function loadMore(){
    if(!["films","series"].includes(category)||pageInfo.loading||!pageInfo.hasMore||pageController.current)return;
    const controller=new AbortController(),context=pageContext.current,next=pageInfo.page+1;
    pageController.current=controller;setPageInfo(v=>({...v,loading:true,error:false}));
    const year=releaseYear?`&year=${encodeURIComponent(releaseYear)}`:'';
    try{
      const response=await fetch(`/api/entertainment?category=${category}&filter=${encodeURIComponent(debouncedFilter)}${year}&page=${next}`,{signal:controller.signal});
      if(!response.ok)throw Error('Could not load more');const data=await response.json();
      if(controller.signal.aborted||pageContext.current!==context)return;
      if(!Array.isArray(data.items)||data.page!==next)throw Error('Invalid catalogue response');
      setEntertainmentItems(old=>{const ids=new Set(old.map(x=>x.id));return [...old,...data.items.filter((x:EntertainmentItem)=>{if(!x||typeof x.id!=='string'||ids.has(x.id))return false;ids.add(x.id);return true})]});
      setPageInfo({page:next,hasMore:data.hasMore===true,loading:false,error:false,limitReached:data.limitReached===true});
    }catch{if(!controller.signal.aborted&&pageContext.current===context)setPageInfo(v=>({...v,loading:false,error:true}))}
    finally{if(pageController.current===controller)pageController.current=null}
  }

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
        {(!titleCategory || selectedView === "titles") && <details className="w-full rounded-lg bg-zinc-900/70 px-3 py-2"><summary className="cursor-pointer text-sm font-semibold">Featured filters {customFilter ? `· ${customFilter}` : ""}{releaseYear ? ` · ${releaseYear}` : ""} ▾</summary><div className="mt-3 flex flex-wrap items-center gap-2">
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
            onChange={(e) => setCustomFilter(e.target.value)}
            placeholder="Filter (e.g. 90s, Uganda, Lo-Fi)..."
            className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:border-white focus:outline-none"
          />
          {(category === "films" || category === "series") && <label className="flex items-center gap-2 text-xs text-zinc-300">{category === "films" ? "Release year" : "First aired"}<select aria-label={category === "films" ? "Release year" : "First aired year"} value={releaseYear} onChange={e=>setReleaseYear(e.target.value)} className="rounded-full border border-white/15 bg-zinc-900 px-3.5 py-1.5 text-xs text-white"><option value="">Any year</option>{Array.from({length:new Date().getFullYear()+3-1888},(_,i)=>new Date().getFullYear()+2-i).map(year=><option key={year} value={year}>{year}</option>)}</select></label>}
        </div>{(category === "films" || category === "series") && <p className="mt-2 text-xs text-zinc-400">Year applies to featured {category === "films" ? "films" : "series"}, not YouTube videos.</p>}{(customFilter||releaseYear)&&<button onClick={()=>{setCustomFilter("");setReleaseYear("")}} className="mt-2 text-xs underline text-zinc-400">Clear filters</button>}</details>}
      </div>

      {titleCategory ? <div className="my-5" role="group" aria-label="Content view"><p className="mb-2 text-xs text-zinc-400">Choose what to browse</p><div className="flex flex-wrap gap-2">{([['titles',category==='films'?'Films':category==='series'?'Series':'Anime'],['youtube','YouTube videos']] as const).map(([view,label])=><button key={view} type="button" aria-pressed={selectedView===view} onClick={()=>{if(view==='youtube'){pageController.current?.abort();pageController.current=null;setPageInfo(v=>({...v,loading:false}))}setTitleView({context:sourceContext,view})}} className={`rounded-full px-4 py-2 text-sm font-bold ${selectedView===view?'bg-white text-black':'bg-zinc-800 text-zinc-300'}`}>{label}</button>)}</div>{selectedView==='youtube'&&<p className="mt-2 text-xs text-zinc-400">YouTube videos may include trailers, clips and other results—not necessarily full titles.</p>}</div> : <SourceControls enabled={enabled} toggle={toggle} label="Featured" />}
      {((titleCategory && selectedView==='youtube') || (!titleCategory && ready && enabled.youtube))&&<YouTubeExplore key={category} identity={category==='films'?'youtube-film':category==='series'?'youtube-series':category==='anime'?'youtube-anime':category} topic={category==='films'?'movies':category==='series'?'television series':category==='anime'?'anime':category==='mixes'?'dj mixes':category==='playlists'?'music playlist':category==='podcasts'?'podcasts':'music'} presets={CATEGORY_OPTIONS[category]?.filter(x=>x!=="Trending")||[]}/>}
      {((titleCategory && selectedView==='titles') || (!titleCategory && ready && enabled.featured))&&<>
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
                onClick={() => setCustomFilter(opt === "Trending" ? "" : opt)}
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

      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 mt-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="aspect-video animate-pulse rounded-md bg-zinc-900" />
          ))}
        </div>
      ) : (
        <div className="space-y-10 mt-6">
          {!entertainmentItems.length && !discoverItems.length && (loadError ? <p role="status" className="text-sm text-zinc-400">Featured results could not load. Try again or choose another topic.</p> : <p role="status" className="text-sm text-zinc-400">No featured results are available for this selection. Try another topic or clear the filter.</p>)}
          {entertainmentItems.length > 0 && (
            <section>
              <h2 className="text-lg font-bold text-white mb-3">
                {customFilter ? `${customFilter} · ` : ""}{category === "films" ? "Films" : category === "series" ? "Series" : category === "anime" ? "Anime" : "Series"}
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
                {entertainmentItems.map((item) => (
                  <div key={item.id} className="group text-left rounded-md overflow-hidden border border-[#2a2b36] bg-[#14141a] transition hover:border-[#686c82]">
                  <button type="button" aria-label={`Play ${item.title}`} disabled={!playableEntertainment(item)} className="block w-full text-left disabled:cursor-not-allowed disabled:opacity-70" onClick={() => {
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
              {pageInfo.hasMore&&<button type="button" onClick={()=>void loadMore()} disabled={pageInfo.loading} className="mt-5 rounded border border-white/20 px-4 py-2 text-sm font-semibold disabled:opacity-50">{pageInfo.loading?'Loading more…':pageInfo.error?'Retry loading more':'Load more titles'}</button>}
              {pageInfo.error&&<p role="status" className="mt-2 text-sm text-amber-200">More titles could not be loaded. Your current results are still here.</p>}
              {pageInfo.limitReached&&<p className="mt-2 text-sm text-zinc-400">You have reached the available page limit for this selection.</p>}
            </section>
          )}

          {discoverItems.length > 0 && (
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
      )}

      </>}
      {details&&<EntertainmentDetails item={details} queue={entertainmentItems.map(playableEntertainment).filter((value): value is DiscoverItem => value !== null)} onClose={closeDetails}/>}
    </div>
  );
}
