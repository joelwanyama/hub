"use client";
import React,{useEffect,useState} from 'react';
import Link from 'next/link';
import {useHub} from '@/lib/store';
import {historyFor,HISTORY_EVENT} from '@/lib/history';
import {formatPosition,hideNativeProgress,nativeProgressFor,NATIVE_PROGRESS_EVENT,type NativeProgress} from '@/lib/nativeProgress';
import {useGlobalPlayer} from '@/components/GlobalPlayerContext';
import type {DiscoverItem} from '@/app/api/discover/route';
export function ContinueWatching(){
 const {activeProfile}=useHub(),{playItem}=useGlobalPlayer();
 const [data,setData]=useState<{profile:string;items:{item:DiscoverItem;progress:NativeProgress}[]}>({profile:'',items:[]});
 useEffect(()=>{const update=()=>{const progress=nativeProgressFor(activeProfile.id);const items=historyFor(activeProfile.id).filter(i=>!!progress[i.id]).map(item=>({item,progress:progress[item.id]})).sort((a,b)=>b.progress.updatedAt-a.progress.updatedAt);setData({profile:activeProfile.id,items})};update();window.addEventListener(HISTORY_EVENT,update);window.addEventListener(NATIVE_PROGRESS_EVENT,update);window.addEventListener('focus',update);return()=>{window.removeEventListener(HISTORY_EVENT,update);window.removeEventListener(NATIVE_PROGRESS_EVENT,update);window.removeEventListener('focus',update)}},[activeProfile.id]);
 const items=data.profile===activeProfile.id?data.items:[];
 if(!items.length)return null;
 return <section aria-label="Continue watching" className="px-4 md:px-10 mx-auto max-w-[1600px] mt-8"><div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">Continue watching</h2><Link href="/history" className="text-sm text-zinc-400 underline">View history →</Link></div><p className="mt-1 text-xs text-zinc-400">Saved positions for supported Hub videos on this device. Other players may not share progress.</p><div className="mt-3 flex gap-3 overflow-x-auto pb-3">{items.map(({item,progress})=><div key={item.id} className="w-52 shrink-0 overflow-hidden rounded bg-zinc-900"><button type="button" aria-label={`Continue ${item.title}`} onClick={()=>playItem(item,items.map(x=>x.item))} className="w-full text-left">{item.thumbnailUrl?<img src={item.thumbnailUrl} alt="" className="aspect-video w-full object-cover"/>:<div className="aspect-video bg-zinc-800"/>}<div className="h-1 bg-zinc-700"><div className="h-full bg-red-500" style={{width:`${Math.max(0,Math.min(100,progress.position/progress.duration*100))}%`}}/></div><p className="px-3 pt-2 text-sm font-semibold">{item.title}</p><p className="px-3 pt-1 text-xs text-zinc-400">Position {formatPosition(progress.position)} of {formatPosition(progress.duration)}</p></button><button type="button" aria-label={`Remove ${item.title} from Continue watching`} onClick={()=>hideNativeProgress(activeProfile.id,item.id)} className="m-3 text-xs text-zinc-400 underline">Remove</button></div>)}</div></section>
}
