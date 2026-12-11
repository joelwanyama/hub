"use client";
import {readSavedListForEdit} from '@/lib/myList';
export const WATCH_PLAN_EVENT='hub:watch-plan-changed';
export type PlanStatus='want'|'watching'|'finished';
export type PlanFilter='all'|'unset'|PlanStatus;
export type PlanMap=Record<string,PlanStatus>;
const idPattern=/^tmdb-(movie|tv|anime)-\d{1,10}$/;
const key=(profile:string)=>`hub_watch_plan_v1_${profile}`;
const allowed=new Set(['want','watching','finished']);
export function canPlan(id:string){return idPattern.test(id)}
/** Strict reads prevent malformed or unavailable storage being overwritten. */
export function readWatchPlan(profile:string):PlanMap{
 const raw=localStorage.getItem(key(profile));if(raw===null)return {};
 let value:unknown;try{value=JSON.parse(raw)}catch{throw Error('Watch plan could not be read. No changes were made.')}
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Watch plan could not be read. No changes were made.');
 const rows=Object.entries(value);if(rows.length>2000||rows.some(([id,status])=>!canPlan(id)||typeof status!=='string'||!allowed.has(status)))throw Error('Watch plan could not be read. No changes were made.');
 return Object.fromEntries(rows) as PlanMap;
}
/** Only currently saved supported titles can be labeled. One write, without touching saved titles. */
export function setWatchPlan(profile:string,ids:string[],status:PlanStatus|'clear'){
 if(status!=='clear'&&!allowed.has(status))throw Error('Invalid watch plan label.');
 const plan=readWatchPlan(profile),saved=new Set(readSavedListForEdit(profile).map(x=>x.id)),unique=[...new Set(ids)];let changed=0,skipped=0;
 for(const id of unique){if(!canPlan(id)||!saved.has(id)){skipped++;continue}if(status==='clear'){if(plan[id]){delete plan[id];changed++}}else if(plan[id]!==status){plan[id]=status;changed++}}
 if(Object.keys(plan).length>2000)throw Error('Watch plan is full. No changes were made.');
 if(changed){localStorage.setItem(key(profile),JSON.stringify(plan));window.dispatchEvent(new Event(WATCH_PLAN_EVENT))}
 return {changed,skipped};
}
/** Explicit user-confirmed reset; removes even unreadable planning data, not My List. */
export function clearWatchPlan(profile:string){localStorage.removeItem(key(profile));window.dispatchEvent(new Event(WATCH_PLAN_EVENT))}

/** Merge only currently saved, unlabelled supported titles; never overwrite an existing label. */
export function mergeWatchPlan(profile:string,incoming:PlanMap){
 const plan=readWatchPlan(profile),saved=new Set(readSavedListForEdit(profile).map(x=>x.id));let added=0,existing=0,missing=0;
 for(const [id,status] of Object.entries(incoming)){if(!canPlan(id)||!allowed.has(status))throw Error('Invalid watch plan labels.');if(!saved.has(id)){missing++;continue}if(plan[id]){existing++;continue}plan[id]=status;added++}
 if(Object.keys(plan).length>2000)throw Error('Watch plan is full. No labels were changed.');
 if(added){localStorage.setItem(key(profile),JSON.stringify(plan));window.dispatchEvent(new Event(WATCH_PLAN_EVENT))}
 return {added,existing,missing};
}
