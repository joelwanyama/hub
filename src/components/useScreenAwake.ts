"use client";
import {useEffect} from 'react';

/** Keep the visible Hub screen awake; release it when the page is hidden or closed. */
export function useScreenAwake(active:boolean){
 useEffect(()=>{
  if(!active)return;
  const native=(window as Window & {HubNative?:{postMessage:(message:string)=>void}}).HubNative;
  const notify=(awake:boolean)=>{try{const id=globalThis.crypto?.randomUUID?.()||`awake-${Date.now()}-${Math.random().toString(36).slice(2)}`;native?.postMessage(JSON.stringify({id,op:'screen-awake',active:awake}))}catch{}};
  let stopped=false,lock:WakeLockSentinel|null=null,pending=false;
  const release=()=>{const old=lock;lock=null;if(old)void old.release().catch(()=>{})};
  const acquire=async()=>{
   if(stopped||pending||lock||!('wakeLock' in navigator)||document.visibilityState!=='visible')return;
   pending=true;
   try{const next=await navigator.wakeLock.request('screen');if(stopped||document.visibilityState!=='visible'){await next.release();return}lock=next;next.addEventListener('release',()=>{if(lock===next)lock=null})}catch{}finally{pending=false}
  };
  const visibility=()=>{const visible=document.visibilityState==='visible';notify(visible);if(visible)void acquire();else release()};
  // A browser may revoke or refuse a lock; retry on later user interaction or focus.
  const retry=()=>{if(document.visibilityState==='visible')void acquire()};
  document.addEventListener('visibilitychange',visibility);document.addEventListener('pointerdown',retry,{passive:true});document.addEventListener('keydown',retry);window.addEventListener('focus',retry);
  visibility();
  return()=>{stopped=true;document.removeEventListener('visibilitychange',visibility);document.removeEventListener('pointerdown',retry);document.removeEventListener('keydown',retry);window.removeEventListener('focus',retry);release();notify(false)};
 },[active]);
}
