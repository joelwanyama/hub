"use client";
import {encryptLabContent,decryptLabContent} from '@/lib/encryptedTransfer';
import {MY_LIST_CHANGED_EVENT} from '@/lib/myList';
import {CUSTOM_LISTS_EVENT} from '@/lib/customLists';
import {WATCH_PLAN_EVENT} from '@/lib/watchPlan';
import {EPISODE_SELECTION_EVENT} from '@/lib/episodeSelection';
import type {SyncCredentials} from '@/lib/syncLab';
const key=(p:string)=>`hub_sync_safety_v1_${p}`;
const exact=(p:string)=>[`hub_discover_mylist_v1_${p}`,`hub_watch_plan_v1_${p}`,`hub_custom_lists_v1_${p}`];
const prefix=(p:string)=>`hub_episode_v1_${p}_`;
const allowed=(p:string,k:string)=>exact(p).includes(k)||(k.startsWith(prefix(p))&&/^tmdb-(?:tv|anime)-[1-9]\d{0,9}$/.test(k.slice(prefix(p).length)));
type Row=[string,string|null];
export function snapshotSafetyScope(profile:string):Row[]{const names=new Set(exact(profile));for(const k of Object.keys(localStorage))if(allowed(profile,k))names.add(k);return [...names].sort().map(k=>[k,localStorage.getItem(k)])}
export function hasSafetyCopy(profile:string){return localStorage.getItem(key(profile))!==null}
export function safetyRaw(profile:string){return localStorage.getItem(key(profile))}
export async function prepareSafety(profile:string,c:SyncCredentials){if(hasSafetyCopy(profile))throw Error('A previous local safety copy needs review first.');const rows=snapshotSafetyScope(profile),encrypted=await encryptLabContent({format:'hub-unified-local-safety',version:1,profile,rows},c.recoveryKey);return {rows,encrypted}}
export function saveSafety(profile:string,rows:Row[],encrypted:string){if(hasSafetyCopy(profile)||JSON.stringify(snapshotSafetyScope(profile))!==JSON.stringify(rows))throw Error('Local data or safety copy changed. No merge was started.');localStorage.setItem(key(profile),encrypted)}
export function clearSafetyIfSame(profile:string,raw:string){if(localStorage.getItem(key(profile))===raw)localStorage.removeItem(key(profile))}
export function discardSafety(profile:string){localStorage.removeItem(key(profile))}
export async function inspectSafety(profile:string,c:SyncCredentials){const raw=safetyRaw(profile);if(!raw)throw Error('No local safety copy is available.');const value=await decryptLabContent(raw,c.recoveryKey);if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid safety copy.');const x=value as Record<string,unknown>;if(x.format!=='hub-unified-local-safety'||x.version!==1||x.profile!==profile||!Array.isArray(x.rows))throw Error('This safety copy does not match this profile.');const rows=x.rows as unknown[];if(rows.length>10003)throw Error('Invalid safety copy.');const seen=new Set<string>();for(const r of rows){if(!Array.isArray(r)||r.length!==2||typeof r[0]!=='string'||!allowed(profile,r[0])||!(typeof r[1]==='string'||r[1]===null)||seen.has(r[0]))throw Error('Invalid safety copy.');seen.add(r[0])}if(exact(profile).some(k=>!seen.has(k)))throw Error('Invalid safety copy.');const before=rows as Row[],current=snapshotSafetyScope(profile);if(safetyRaw(profile)!==raw)throw Error('The safety copy changed; review again.');const saved=new Map(before),now=new Map(current),keys=new Set([...saved.keys(),...now.keys()]);let changed=0;for(const k of keys)if((saved.get(k)??null)!==(now.get(k)??null))changed++;return {raw,before,current,changed}}
export type SafetyReview=Awaited<ReturnType<typeof inspectSafety>>;
export function restoreSafety(profile:string,review:SafetyReview){if(safetyRaw(profile)!==review.raw||JSON.stringify(snapshotSafetyScope(profile))!==JSON.stringify(review.current))throw Error('This profile or safety copy changed since review. No restore was attempted.');const before=new Map(review.before),current=snapshotSafetyScope(profile),keys=[...new Set([...current.map(x=>x[0]),...before.keys()])].sort();let completed=0;try{for(const k of keys){const desired=before.get(k)??null;if(localStorage.getItem(k)===desired)continue;if(desired===null)localStorage.removeItem(k);else localStorage.setItem(k,desired);completed++}}catch(e){throw Error(`Restore stopped after ${completed} storage changes; the profile may be partially restored. The encrypted safety copy remains. ${e instanceof Error?e.message:''}`)}finally{if(completed)for(const event of [MY_LIST_CHANGED_EVENT,CUSTOM_LISTS_EVENT,WATCH_PLAN_EVENT,EPISODE_SELECTION_EVENT])window.dispatchEvent(new Event(event))}return completed}
