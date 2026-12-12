"use client";
import {useEffect} from 'react';
/** Keep the display awake only during visible playback where supported. */
export function useScreenAwake(active:boolean){
 useEffect(()=>{
  if(!active)return;
  const native=(window as Window & {HubNative?:{postMessage:(message:string)=>void}}).HubNative;
  const notify=(awake:boolean)=>{try{native?.postMessage(JSON.stringify({id:crypto.randomUUID(),op:'screen-awake',active:awake}))}catch{}};
  notify(true);
  let stopped=false,lock:WakeLockSentinel|null=null,pending=false;
  const release=()=>{const old=lock;lock=null;if(old)void old.release().catch(()=>{})};
  const acquire=async()=>{
   if(stopped||pending||lock||!('wakeLock' in navigator)||document.visibilityState!=='visible')return;
   pending=true;try{const next=await navigator.wakeLock.request('screen');if(stopped||document.visibilityState!=='visible'){await next.release();return}lock=next;next.addEventListener('release',()=>{if(lock===next)lock=null})}catch{}finally{pending=false}
  };
  const visibility=()=>{if(document.visibilityState==='visible')void acquire();else release()};
  document.addEventListener('visibilitychange',visibility);void acquire();
  return()=>{stopped=true;document.removeEventListener('visibilitychange',visibility);release();notify(false)};
 },[active]);
}
