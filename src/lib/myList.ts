"use client";
import type {DiscoverItem} from '@/app/api/discover/route';
import {sanitizeStoredMatch} from "@/lib/camel";
const LEGACY='hub_discover_mylist_v1';const marker='hub_list_migrated_v1';
export const MY_LIST_CHANGED_EVENT='hub:mylist-changed';
function key(profile:string){return `${LEGACY}_${profile}`}
export function getSavedList(profile:string):DiscoverItem[]{if(typeof window==='undefined')return [];try{let raw=localStorage.getItem(key(profile));if(!raw&&!localStorage.getItem(marker)){const legacy=localStorage.getItem(LEGACY);if(legacy){localStorage.setItem(key(profile),legacy);localStorage.setItem(marker,profile);raw=legacy}}const parsed=raw?JSON.parse(raw):[];return Array.isArray(parsed)?parsed.filter(x=>x&&typeof x.id==='string'):[]}catch{return []}}
export function isInSavedList(id:string,profile:string){return getSavedList(profile).some(x=>x.id===id)}
export function toggleSavedList(item:DiscoverItem,profile:string){const list=readSavedListForEdit(profile);const exists=list.some(x=>x.id===item.id);localStorage.setItem(key(profile),JSON.stringify(exists?list.filter(x=>x.id!==item.id):[sanitizeStoredMatch(item),...list]));window.dispatchEvent(new Event(MY_LIST_CHANGED_EVENT));return !exists}

/** Strict reads prevent a failed or malformed storage read from being replaced by an empty list. */
export function readSavedListForEdit(profile:string):DiscoverItem[]{
  let raw=localStorage.getItem(key(profile));
  if(raw===null&&localStorage.getItem(LEGACY)&&!localStorage.getItem(marker)){
    getSavedList(profile);raw=localStorage.getItem(key(profile));
    if(raw===null)throw Error('Older saved items could not be migrated. No changes were made.');
  }
  if(raw===null)return [];
  let value:unknown;try{value=JSON.parse(raw)}catch{throw Error('My List could not be read. No changes were made.')}
  if(!Array.isArray(value)||value.some(x=>!x||typeof x.id!=='string'))throw Error('My List could not be read. No changes were made.');
  return value as DiscoverItem[];
}
export type RemovedSavedItem={item:DiscoverItem;index:number};
/** Strict reads prevent a failed or malformed storage read from being replaced by an empty list. */
/** Read latest on confirmation, remove only selected IDs and return actual removed entries for undo. */
export function removeSavedItems(profile:string,ids:string[]):RemovedSavedItem[]{
 const selected=new Set(ids),all=readSavedListForEdit(profile);
 const removed=all.flatMap((item,index)=>selected.has(item.id)?[{item:sanitizeStoredMatch(item),index}]:[]);
 if(removed.length){localStorage.setItem(key(profile),JSON.stringify(all.filter(x=>!selected.has(x.id)).map(sanitizeStoredMatch)));window.dispatchEvent(new Event(MY_LIST_CHANGED_EVENT))}
 return removed;
}
/** Merge only absent IDs into the latest list; never overwrite items saved since removal. */
export function restoreSavedItems(profile:string,entries:RemovedSavedItem[]):{restored:number;alreadySaved:number}{
 const all=readSavedListForEdit(profile),ids=new Set(all.map(x=>x.id));let restored=0,alreadySaved=0;
 for(const entry of [...entries].sort((a,b)=>a.index-b.index)){
  if(ids.has(entry.item.id)){alreadySaved++;continue}
  all.splice(Math.min(Math.max(0,entry.index),all.length),0,sanitizeStoredMatch(entry.item));ids.add(entry.item.id);restored++;
 }
 if(restored){localStorage.setItem(key(profile),JSON.stringify(all.map(sanitizeStoredMatch)));window.dispatchEvent(new Event(MY_LIST_CHANGED_EVENT))}
 return {restored,alreadySaved};
}
