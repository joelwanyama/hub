"use client";
import {useEffect, type RefObject} from 'react';
import {reportAndroidMedia} from '@/lib/androidMedia';
// Only used for media elements owned by Hub; never claims control over third-party iframes.
export function useNativeMedia(ref:RefObject<HTMLVideoElement|null>,title:string,artwork?:string){
 useEffect(()=>{const v=ref.current;if(!v)return;
  const report=()=>{window.dispatchEvent(new CustomEvent('hub:media-state',{detail:{supported:true,paused:v.paused}}));reportAndroidMedia(v.ended?'stop':v.paused?'paused':'playing',title,'Hub',{artwork,position:v.currentTime,duration:v.duration})};
  const toggle=()=>{if(v.paused)v.play().catch(()=>report());else v.pause()};
  const play=()=>{v.play().catch(()=>report())},pause=()=>v.pause();
  v.addEventListener('play',report);v.addEventListener('pause',report);v.addEventListener('ended',report);
  const command=(event:Event)=>{const action=(event as CustomEvent).detail;if(action==='play')play();else if(action==='pause')pause();else if(action&&typeof action==='object'&&Number.isFinite(action.seek))v.currentTime=Math.max(0,Math.min(Number.isFinite(v.duration)?v.duration:action.seek,action.seek))};
  window.addEventListener('hub:media-command',command);window.addEventListener('hub:media-toggle',toggle);window.addEventListener('hub:media-query',report);
  if('mediaSession' in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title,artist:'Hub',...(artwork?{artwork:[{src:artwork}]}:{})});navigator.mediaSession.setActionHandler('play',play);navigator.mediaSession.setActionHandler('pause',pause)}catch{}}
  const timer=window.setInterval(()=>{if(!v.paused&&!v.ended)report()},5000);report();return()=>{clearInterval(timer);v.removeEventListener('play',report);v.removeEventListener('pause',report);v.removeEventListener('ended',report);window.removeEventListener('hub:media-command',command);reportAndroidMedia('stop',title);window.removeEventListener('hub:media-toggle',toggle);window.removeEventListener('hub:media-query',report);if('mediaSession' in navigator){try{navigator.mediaSession.setActionHandler('play',null);navigator.mediaSession.setActionHandler('pause',null);navigator.mediaSession.metadata=null}catch{}}window.dispatchEvent(new CustomEvent('hub:media-state',{detail:{supported:false,paused:true}}))}
 },[ref,title,artwork]);
}
