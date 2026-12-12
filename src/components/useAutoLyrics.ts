"use client";
import {useEffect,useState} from 'react';
import {lyricsQuery,similarity} from '@/lib/lyricsMatch';
export function useAutoLyrics(profile:string,trackKey:string|null,title:string,artist:string,playing:boolean){
 const [enabled,setEnabled]=useState(false);
 useEffect(()=>{const read=()=>{try{setEnabled(localStorage.getItem(`hub_auto_lyrics_${profile}`)==='1')}catch{setEnabled(false)}};read();window.addEventListener('hub:auto-lyrics',read);return()=>window.removeEventListener('hub:auto-lyrics',read)},[profile]);
 useEffect(()=>{if(!enabled||!playing||!trackKey||!title||!artist)return;const key=`hub_lyrics_v1:${encodeURIComponent(trackKey)}`;try{if(localStorage.getItem(key))return}catch{return}const ctrl=new AbortController();const query=lyricsQuery(title,artist);if(!query.title||!query.artist)return;
 const params=new URLSearchParams({title:title.slice(0,120),artist:artist.slice(0,120)});fetch(`/api/lyrics?${params}`,{signal:ctrl.signal,cache:'no-store'}).then(r=>r.ok?r.json():null).then(d=>{if(ctrl.signal.aborted||!d||d.instrumental||typeof d.track!=='string'||typeof d.artist!=='string'||similarity(query.title,d.track)<.8||similarity(query.artist,d.artist)<.8)return;const text=d.syncedLyrics||d.plainLyrics;if(typeof text!=='string'||!text.trim()||text.length>100000)return;try{if(!localStorage.getItem(key)){localStorage.setItem(key,text);window.dispatchEvent(new CustomEvent('hub:lyrics-saved',{detail:key}))}}catch{}}).catch(()=>{});return()=>ctrl.abort();
 },[enabled,playing,trackKey,title,artist]);
}
