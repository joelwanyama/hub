"use client";
// Only Hub-owned finite media whose player exposes a trustworthy currentTime.
// Never infer progress for embedded providers or live streams.
export const NATIVE_PROGRESS_EVENT='hub:native-progress';
export type NativeProgress={position:number;duration:number;updatedAt:number};
const allowed=new Set(['open-film-big-buck-bunny']);
const suppressed=new Set<string>();
const sessionKey=(profile:string,id:string)=>`${profile}:${id}`;
export function startNativeProgressSession(profile:string,id:string){suppressed.delete(sessionKey(profile,id))}
export function hideNativeProgress(profile:string,id:string){if(!allowed.has(id))return;suppressed.add(sessionKey(profile,id));clearNativeProgress(profile,id)}
export function clearAllNativeProgress(profile:string){for(const id of allowed)hideNativeProgress(profile,id)}
const key=(profile:string)=>`hub_native_progress_v1_${profile}`;
const valid=(v:NativeProgress)=>Number.isFinite(v?.position)&&Number.isFinite(v?.duration)&&Number.isFinite(v?.updatedAt)&&v.duration>=30&&v.duration<=86400&&v.position>=10&&v.position<v.duration-20&&v.position/v.duration<0.95;
export function nativeProgressFor(profile:string):Record<string,NativeProgress>{try{const raw=JSON.parse(localStorage.getItem(key(profile))||'{}');if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};return Object.fromEntries(Object.entries(raw).filter(([id,v])=>allowed.has(id)&&valid(v as NativeProgress))) as Record<string,NativeProgress>}catch{return {}}}
export function clearNativeProgress(profile:string,id?:string){try{const map=nativeProgressFor(profile);if(id)delete map[id];else for(const k of Object.keys(map))delete map[k];localStorage.setItem(key(profile),JSON.stringify(map));window.dispatchEvent(new Event(NATIVE_PROGRESS_EVENT))}catch{}}
export function saveNativeProgress(profile:string,id:string,position:number,duration:number){if(suppressed.has(sessionKey(profile,id))||!allowed.has(id)||!Number.isFinite(position)||!Number.isFinite(duration)||duration<30||duration>86400)return;const next={position,duration,updatedAt:Date.now()};if(!valid(next)){if(nativeProgressFor(profile)[id])clearNativeProgress(profile,id);return}try{const map=nativeProgressFor(profile);map[id]=next;localStorage.setItem(key(profile),JSON.stringify(map));window.dispatchEvent(new Event(NATIVE_PROGRESS_EVENT))}catch{}}
export function formatPosition(seconds:number){const s=Math.floor(Math.max(0,seconds)),h=Math.floor(s/3600),m=Math.floor((s%3600)/60),r=s%60;return h?`${h}:${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`:`${m}:${String(r).padStart(2,'0')}`}
