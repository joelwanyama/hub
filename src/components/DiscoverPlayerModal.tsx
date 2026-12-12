"use client";

import React, { useEffect, useRef, useState } from "react";
import type { DiscoverItem } from "@/app/api/discover/route";
import { SeriesEpisodes } from "./SeriesEpisodes";
import { SaveButton } from "./SaveButton";
import { AnimeYouTubeResults } from "./AnimeYouTubeResults";
import { AnimeFallbackPlayer } from "./AnimeFallbackPlayer";
import { LiveTvPlayer } from "./LiveTvPlayer";
import { useHub } from "@/lib/store";
import { readEpisodeSelection,writeEpisodeSelection } from "@/lib/episodeSelection";
import { OpenFilmPlayer } from "./OpenFilmPlayer";
import { LyricsPanel } from "./LyricsPanel";
import {PlaylistUpNext} from "./PlaylistUpNext";
import {useAutoLyrics} from "./useAutoLyrics";
import { useYouTubePlayer } from "./useYouTubePlayer";
import { useScreenAwake } from "./useScreenAwake";
import { useGlobalPlayer } from "./GlobalPlayerContext";

interface DiscoverPlayerModalProps {
  item: DiscoverItem | null;
  onClose: () => void;
  onMinimize: () => void;
  expanded: boolean;
}

export function DiscoverPlayerModal({ item, onClose, onMinimize, expanded }: DiscoverPlayerModalProps) {
  const { activeProfile,updateProfile } = useHub();
  const {playNextYouTube,hasNextYouTube}=useGlobalPlayer();
  const frameRef = useRef<HTMLDivElement>(null);
  const youtubeFrameRef=useRef<HTMLIFrameElement>(null);
  const [pendingNext,setPendingNext]=useState(false);
  const isYoutubePlayer=!!item&&/^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i.test(item.embedUrl);
  const yt=useYouTubePlayer(youtubeFrameRef,!!item&&isYoutubePlayer,()=>{if(item?.kind==='video'&&activeProfile.autoplayNext&&hasNextYouTube)setPendingNext(true)},item?.title||'YouTube',item?.creator||'',item?.thumbnailUrl||'');
  useScreenAwake(!!item&&expanded&&isYoutubePlayer&&yt.playing);
  useEffect(()=>{if(!pendingNext)return;if(!activeProfile.autoplayNext||!hasNextYouTube||!expanded){setPendingNext(false);return}const maybeNext=()=>{const frame=youtubeFrameRef.current,clip=frame?.closest('.overflow-y-auto');if(!frame||document.visibilityState!=='visible')return;const r=frame.getBoundingClientRect(),c=clip?.getBoundingClientRect();const width=Math.max(0,Math.min(r.right,window.innerWidth,c?.right??Infinity)-Math.max(r.left,0,c?.left??0));const height=Math.max(0,Math.min(r.bottom,window.innerHeight,c?.bottom??Infinity)-Math.max(r.top,0,c?.top??0));if(r.width>0&&r.height>0&&width*height>r.width*r.height/2){setPendingNext(false);playNextYouTube()}};maybeNext();window.addEventListener('scroll',maybeNext,true);window.addEventListener('resize',maybeNext);document.addEventListener('visibilitychange',maybeNext);return()=>{window.removeEventListener('scroll',maybeNext,true);window.removeEventListener('resize',maybeNext);document.removeEventListener('visibilitychange',maybeNext)}},[pendingNext,activeProfile.autoplayNext,hasNextYouTube,expanded,playNextYouTube]);
  const [fullScreenError, setFullScreenError] = useState("");
  const [lyricsOpen,setLyricsOpen]=useState(false);
  const [lyricsStarted,setLyricsStarted]=useState(false);
  const [playlistTrack,setPlaylistTrack]=useState<{id:string;title:string;artist:string}|null>(null);
  useEffect(()=>{if(item?.kind!=='playlist'||!yt.videoId){setPlaylistTrack(null);return}const id=yt.videoId,controller=new AbortController();setPlaylistTrack(null);fetch(`/api/youtube/track?video=${encodeURIComponent(id)}`,{signal:controller.signal}).then(r=>{if(!r.ok)throw Error();return r.json()}).then(d=>{if(!controller.signal.aborted&&d.id===id&&typeof d.title==='string'&&typeof d.artist==='string')setPlaylistTrack(d)}).catch(()=>{});return()=>controller.abort()},[item?.kind,yt.videoId]);
  const autoTrack=item?.kind==='playlist'?playlistTrack:(item&&isYoutubePlayer&&item.kind==='video'?{id:item.id,title:item.title,artist:item.creator}:null);
  useAutoLyrics(activeProfile.id,autoTrack?`${activeProfile.id}:${autoTrack.id}`:null,autoTrack?.title||'',autoTrack?.artist||'',yt.playing);
  useEffect(()=>{if(playlistTrack)yt.setMediaInfo(playlistTrack.title,playlistTrack.artist,`https://i.ytimg.com/vi/${playlistTrack.id}/hqdefault.jpg`)},[playlistTrack,yt.setMediaInfo]);
  const [season, setSeason] = useState(()=>item ? readEpisodeSelection(activeProfile.id,item.id).season : 1);
  const [episode, setEpisode] = useState(()=>item ? readEpisodeSelection(activeProfile.id,item.id).episode : 1);
  const [playerAttempt, setPlayerAttempt] = useState(0);
  const [animeSources, setAnimeSources] = useState<{episodes:{title:string;site:string;url:string}[]; links:{site:string;url:string}[]; trailer:string|null; error?:string}|null>(null);
  useEffect(() => {
    setAnimeSources(null);
    if (!item?.id.startsWith("anilist-")) return;
    let cancelled = false;
    fetch(`/api/anime?id=${encodeURIComponent(item.id.slice(8))}`).then(r => r.json()).then(data => { if (!cancelled) setAnimeSources(data); }).catch(() => { if (!cancelled) setAnimeSources({episodes:[], links:[], trailer:null, error:"Could not load sources."}); });
    return () => { cancelled = true; };
  }, [item?.id]);

  useEffect(() => {
    if (!item) return;
    setLyricsOpen(false);
    setLyricsStarted(false);

    const selection = (item.id.startsWith("tmdb-tv-") || item.id.startsWith("tmdb-anime-")) ? readEpisodeSelection(activeProfile.id,item.id) : {season:1,episode:1};
    setSeason(selection.season); setEpisode(selection.episode); setPlayerAttempt(0);
  }, [item?.id, activeProfile.id]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && expanded) onMinimize();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, onMinimize, expanded]);

  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [expanded]);

  if (!item) return null;

  const isTmdbAnime = item.id.startsWith("tmdb-anime-");
  const isTmdbTv = item.id.startsWith("tmdb-tv-") || isTmdbAnime;
  const isAnilist = item.id.startsWith("anilist-");
  const isLiveTv = item.id.startsWith("livetv-");
  const isOpenFilm = item.id === "open-film-big-buck-bunny";
  const hasLyrics = isYoutubePlayer && (item.kind === "playlist" || (item.kind === "video" && !item.id.startsWith("tmdb-") && !isAnilist && !isLiveTv));
  const tmdbTvId = isTmdbTv ? item.id.replace(/^tmdb-(?:tv|anime)-/, "") : "";

  const isCinema = isOpenFilm || isTmdbTv || item.id.startsWith("tmdb-movie-") || isAnilist;
  const isYouTube = /^https:\/\/(www\.)?(youtube\.com|youtube-nocookie\.com)\/embed\//i.test(item.embedUrl);
  let youtubeLink = "";
  try { const u = new URL(item.watchUrl); if (["youtube.com","www.youtube.com","youtu.be"].includes(u.hostname) && u.protocol === "https:") youtubeLink = u.href; } catch {}
  const rememberEpisode = (nextSeason:number, nextEpisode:number) => {
    writeEpisodeSelection(activeProfile.id,item.id,{season:nextSeason,episode:nextEpisode});
    setSeason(nextSeason); setEpisode(nextEpisode);
  };
  const enterFullScreen = async () => {
    try {
      if (!frameRef.current?.requestFullscreen) throw new Error('unsupported');
      await frameRef.current.requestFullscreen();
      const orientation = screen.orientation as ScreenOrientation & {lock?: (mode:string)=>Promise<void>};
      if (orientation?.lock) orientation.lock('landscape').catch(()=>{});
      setFullScreenError('');
    } catch { setFullScreenError('Full screen is unavailable here. Try the player’s own full-screen control.'); }
  };
  const activeEmbedUrl = isTmdbTv
    ? `https://vidsrc.to/embed/tv/${tmdbTvId}/${season}/${episode}`
    : item.embedUrl;

  return (
    <div
      role="dialog" aria-modal={expanded ? "true" : undefined} aria-label={`Player: ${item.title}`}
      data-compact={isYouTube&&!expanded ? "true" : undefined}
      className={expanded ? "fixed inset-0 z-50 flex items-center justify-center bg-black/95 md:p-6" : "fixed bottom-32 right-2 z-30"}
      style={{ display: expanded || isYouTube ? undefined : "none" }}
      aria-hidden={!expanded&&!isYouTube}
      onClick={expanded ? onClose : undefined}
    >
      <div
        className="relative h-[100dvh] md:h-auto md:max-h-[94dvh] w-full max-w-6xl overflow-y-auto bg-zinc-950 md:rounded-xl md:border md:border-white/15 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div data-player-header className={`relative overflow-hidden border-b border-white/10 ${isCinema ? "bg-zinc-950" : isLiveTv ? "bg-zinc-900" : "bg-[#111019]"}`}>
          {item.thumbnailUrl && <img src={item.thumbnailUrl} alt="" className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${isCinema ? "object-center opacity-65" : "opacity-35"}`} />}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/30" /><div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-zinc-950 via-black/10 to-black/30" />
          <div className={`relative flex items-end justify-between gap-3 px-4 py-5 md:px-7 md:py-7 ${isCinema ? "min-h-44 md:min-h-60" : "min-h-28 md:min-h-36"}`}>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="rounded bg-red-600/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                {isLiveTv ? "LIVE TV" : (isAnilist || isTmdbAnime) ? "ANIME" : isTmdbTv ? "SERIES" : (isOpenFilm || item.id.startsWith("tmdb-movie-")) ? "FILM" : item.kind === "playlist" ? "PLAYLIST" : hasLyrics ? "MUSIC" : "VIDEO"}
              </span>
              <span className="text-xs text-zinc-400">{item.durationLabel}</span>
            </div>
            <h3 className={`mt-2 line-clamp-2 font-extrabold tracking-tight text-white drop-shadow-lg ${isCinema ? "text-3xl md:text-5xl" : "text-xl md:text-3xl"}`}>
              {item.title}
            </h3>
            <p className="mt-1 line-clamp-2 max-w-2xl text-xs text-zinc-200 md:text-sm">{item.creator}</p>{isTmdbTv && <p className="mt-2 text-xs font-semibold text-white/80">Season {season} · Episode {episode}</p>}
          </div>

          <div className="flex max-w-[42%] shrink-0 flex-wrap items-center justify-end gap-2">
            <SaveButton item={item} variant="pill" />
            {hasLyrics && <button
              type="button"
              onClick={() => {setLyricsStarted(true);setLyricsOpen(v=>!v)}}
              className="rounded-md border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/15"
            >
              {lyricsOpen ? "Hide lyrics" : "Lyrics"}
            </button>}
            <button
              type="button"
              onClick={onMinimize}
              aria-label="Minimize player"
              className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
            >
              −
            </button>
            <button type="button" onClick={onClose} aria-label="Close player" className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-white/20">✕</button>
          </div>
          </div>
        </div>

        {/* Body */}
        <div data-player-body>
          <>
            {isOpenFilm ? <OpenFilmPlayer url={item.embedUrl} title={item.title} artwork={item.thumbnailUrl}/> : isLiveTv ? <LiveTvPlayer url={item.embedUrl} title={item.title} onReturn={onClose} /> : isAnilist ? (
              <div className="max-h-[65vh] overflow-y-auto p-5">
                <AnimeFallbackPlayer title={item.title} />
                <details className="mt-3 rounded-lg border border-white/10 p-3"><summary className="cursor-pointer text-sm font-semibold">More options</summary>
                <AnimeYouTubeResults title={item.title} />
                {!animeSources ? <p className="mt-4 text-sm text-zinc-400">Loading…</p> : <>
                  {animeSources.error && <p className="mt-4 text-sm text-amber-400">{animeSources.error}</p>}
                  {!!animeSources.links?.length && <div className="mt-4 flex flex-wrap gap-2">{animeSources.links.map((link, i) => <a key={i} href={link.url} target="_blank" rel="noopener noreferrer" className="rounded bg-red-700 px-3 py-2 text-sm">Watch on {link.site} ↗</a>)}</div>}
                  {!!animeSources.episodes?.length && <div className="mt-5"><h4 className="font-bold">Available episode links</h4><div className="mt-2 grid gap-2">{animeSources.episodes.map((ep,i) => <a key={i} href={ep.url} target="_blank" rel="noopener noreferrer" className="rounded bg-zinc-900 px-3 py-2 text-sm hover:bg-zinc-800">{ep.title} · {ep.site} ↗</a>)}</div></div>}

                  {animeSources.trailer && <a href={animeSources.trailer} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm underline">Watch trailer on YouTube ↗</a>}
                </>}</details>
              </div>
            ) : <div data-player-frame ref={frameRef} className={`aspect-video w-full bg-black ${isYouTube?"min-h-[200px]":""}`}>
              {<iframe
                ref={isYouTube?youtubeFrameRef:undefined}
                key={`${item.id}-${season}-${episode}-${playerAttempt}`}
                src={isYouTube ? (()=>{try{const u=new URL(activeEmbedUrl);u.searchParams.set('enablejsapi','1');u.searchParams.set('autoplay','1');if(typeof window!=='undefined')u.searchParams.set('origin',window.location.origin);return u.href}catch{return activeEmbedUrl}})() : activeEmbedUrl}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full border-0"
              />}
            </div>}

            {isTmdbTv && <SeriesEpisodes id={tmdbTvId} season={season} episode={episode} onSeason={n=>rememberEpisode(n,1)} onEpisode={n=>rememberEpisode(season,n)}/>}
            {isYouTube&&<div className="flex flex-wrap items-center gap-2 px-4 py-3 text-xs"><button type="button" onClick={()=>yt.seek(-10)} disabled={yt.status!=='ready'} className="rounded bg-zinc-800 px-3 py-2 disabled:opacity-40" aria-label="Back 10 seconds">↶ 10s</button><button type="button" onClick={()=>yt.seek(10)} disabled={yt.status!=='ready'} className="rounded bg-zinc-800 px-3 py-2 disabled:opacity-40" aria-label="Forward 10 seconds">10s ↷</button>{item.kind==='playlist'&&lyricsOpen&&yt.playlist.length>1&&<button type="button" role="switch" aria-label="Shuffle playlist" aria-checked={yt.shuffle} onClick={yt.toggleShuffle} className="rounded bg-zinc-800 px-3 py-2">Shuffle {yt.shuffle?'on':'off'}</button>}{item.kind==='video'&&<><button type="button" role="switch" aria-label="Autoplay next" aria-checked={activeProfile.autoplayNext} onClick={()=>updateProfile(activeProfile.id,{autoplayNext:!activeProfile.autoplayNext})} className="rounded bg-zinc-800 px-3 py-2">Autoplay {activeProfile.autoplayNext?'on':'off'}</button>{hasNextYouTube&&<button type="button" onClick={playNextYouTube} className="rounded bg-zinc-800 px-3 py-2">Next ⏭</button>}</>}{pendingNext&&<span role="status">Scroll to the player to continue.</span>}{yt.blocked&&<span role="status">Tap play to continue.</span>}</div>}
            {!isAnilist && !isLiveTv && !isOpenFilm && <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-zinc-400"><button type="button" onClick={enterFullScreen} className="rounded bg-zinc-800 px-3 py-2 font-semibold text-white hover:bg-zinc-700">Full screen</button>{fullScreenError && <span role="status">{fullScreenError}</span>}{!isYouTube && <button type="button" onClick={()=>setPlayerAttempt(n=>n+1)} className="rounded bg-zinc-800 px-3 py-2 font-semibold text-white hover:bg-zinc-700">Reload player</button>}{isYouTube && youtubeLink && <a href={youtubeLink} target="_blank" rel="noopener noreferrer" className="underline text-zinc-300">Not playing? Open on YouTube ↗</a>}</div>}
          </>
        </div>
        {expanded&&isYouTube&&item.kind==='playlist'&&!lyricsOpen&&yt.playlist.length>0&&yt.playlistIndex>=0&&<PlaylistUpNext ids={yt.playlist} index={yt.playlistIndex} onPlay={yt.selectPlaylist} shuffle={yt.shuffle} onShuffle={yt.toggleShuffle}/>}
        {lyricsStarted&&isYouTube&&(item.kind!=='playlist'||playlistTrack)?<LyricsPanel key={`${activeProfile.id}:${playlistTrack?.id||item.id}`} trackKey={`${activeProfile.id}:${playlistTrack?.id||item.id}`} shown={lyricsOpen} track={playlistTrack?.title||item.title} artist={playlistTrack?.artist||item.creator} clock={yt.clock} state={yt.status}/>:lyricsStarted&&lyricsOpen&&item.kind==='playlist'?<p role="status" className="p-4 text-sm text-zinc-400">Waiting for the current track’s details…</p>:null}
        {lyricsStarted&&!isYouTube&&lyricsOpen&&<p role="status" className="p-4 text-sm text-zinc-400">Lyrics timing is not available for this player.</p>}
      </div>
    </div>
  );
}
