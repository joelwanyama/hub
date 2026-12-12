"use client";
import type {DiscoverItem} from '@/app/api/discover/route';
const LEGACY='hub_discover_mylist_v1';const marker='hub_list_migrated_v1';
export const MY_LIST_CHANGED_EVENT='hub:mylist-changed';
function key(profile:string){return `${LEGACY}_${profile}`}
export function getSavedList(profile:string):DiscoverItem[]{if(typeof window==='undefined')return [];try{let raw=localStorage.getItem(key(profile));if(!raw&&!localStorage.getItem(marker)){const legacy=localStorage.getItem(LEGACY);if(legacy){localStorage.setItem(key(profile),legacy);localStorage.setItem(marker,profile);raw=legacy}}const parsed=raw?JSON.parse(raw):[];return Array.isArray(parsed)?parsed:[]}catch{return []}}
export function isInSavedList(id:string,profile:string){return getSavedList(profile).some(x=>x.id===id)}
export function toggleSavedList(item:DiscoverItem,profile:string){const list=getSavedList(profile);const exists=list.some(x=>x.id===item.id);try{localStorage.setItem(key(profile),JSON.stringify(exists?list.filter(x=>x.id!==item.id):[item,...list]));window.dispatchEvent(new Event(MY_LIST_CHANGED_EVENT))}catch{}return !exists}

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
