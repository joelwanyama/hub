"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';

type Entry = {id:string; snippet?: {title?:string; channelTitle?:string; resourceId?:{channelId?:string}}; status?:{privacyStatus?:string}};
type Section = {items:Entry[]; error?:string};
type Library = {connected:boolean; playlists?:Section; likes?:Section; subscriptions?:Section; error?:string};
export default function YouTubeLibrary() {
  const [library,setLibrary] = useState<Library|null>(null);
  const [failed,setFailed] = useState(false);
  useEffect(() => { const status = new URLSearchParams(window.location.search).get('youtube_sync'); if (status && status !== 'connected') { setLibrary({connected:false, error:`YouTube connection failed (${status}). Please try again.`}); return; } fetch('/api/youtube/library', {cache:'no-store'}).then(r=>r.json()).then(setLibrary).catch(()=>setFailed(true)); },[]);
  async function disconnect() { await fetch('/api/youtube/library',{method:'DELETE'}); setLibrary({connected:false}); }
  const sections = library?.connected ? [
    {title:'Your playlists', section:library.playlists, url:(x:Entry)=>`https://www.youtube.com/playlist?list=${encodeURIComponent(x.id)}`},
    {title:'Liked videos', section:library.likes, url:(x:Entry)=>`https://www.youtube.com/watch?v=${encodeURIComponent(x.id)}`},
    {title:'Subscriptions', section:library.subscriptions, url:(x:Entry)=>`https://www.youtube.com/channel/${encodeURIComponent(x.snippet?.resourceId?.channelId || '')}`},
  ] : [];
  return <main className="min-h-screen bg-[#0b0b0f] pt-24 pb-16 px-4 md:px-10 max-w-[1400px] mx-auto text-white">
    <h1 className="text-3xl font-bold">Your YouTube library</h1>
    <p className="text-zinc-400 mt-2 text-sm">View up to 25 playlists, liked videos and subscriptions. Items open on YouTube; access expires after about an hour.</p>
    {failed ? <p className="mt-6">Could not load your library. Please try again.</p> : !library ? <p className="mt-6">Loading…</p> : !library.connected ? <div className="mt-6"><p>{library.error || 'Not connected to YouTube.'}</p><a className="inline-block mt-4 rounded bg-red-600 px-4 py-2 font-bold" href="/api/youtube/auth">Connect YouTube</a></div> : <>
      <button onClick={disconnect} className="mt-5 rounded border border-white/30 px-4 py-2 text-sm">Disconnect this session</button>
      {sections.map(({title,section,url}) => <section key={title} className="mt-8"><h2 className="text-xl font-bold">{title}</h2>{section?.error ? <p className="text-amber-300 mt-2 text-sm">Could not load: {section.error}</p> : !section?.items.length ? <p className="text-zinc-400 mt-2 text-sm">No items returned.</p> : <ul className="mt-3 grid gap-2 md:grid-cols-2">{section.items.map(x=><li key={x.id}><a href={url(x)} target="_blank" rel="noopener noreferrer" className="block rounded bg-zinc-900 p-3 hover:bg-zinc-800"><strong>{x.snippet?.title || 'Untitled'}</strong><span className="block text-zinc-400 text-xs mt-1">{x.snippet?.channelTitle} {x.status?.privacyStatus === 'private' ? ' · Private' : ''} · Open on YouTube ↗</span></a></li>)}</ul>}</section>)}
    </>}
    <p className="mt-10 text-sm text-zinc-400"><Link href="/">← Back to Hub</Link></p>
  </main>;
}
