"use client";

/** Collections hold saved item IDs only. Editing always reads the latest valid profile data. */
export type CustomList={id:string;name:string;items:string[]};
export const CUSTOM_LISTS_EVENT='hub:custom-lists-changed';
const key=(profile:string)=>`hub_custom_lists_v1_${profile}`;
const validId=(id:unknown):id is string=>typeof id==='string'&&id.length>0&&id.length<=200;
function read(profile:string):CustomList[]{
 const raw=localStorage.getItem(key(profile));if(raw===null)return [];
 let data:unknown;try{data=JSON.parse(raw)}catch{throw Error('Collections could not be read. No changes were made.')}
 if(!Array.isArray(data)||data.length>20)throw Error('Collections could not be read. No changes were made.');
 const ids=new Set<string>();
 for(const x of data){if(!x||typeof x!=='object'||!validId(x.id)||ids.has(x.id)||typeof x.name!=='string'||!x.name.trim()||x.name.length>60||!Array.isArray(x.items)||x.items.length>500||x.items.some((id:unknown)=>!validId(id))||new Set(x.items).size!==x.items.length)throw Error('Collections could not be read. No changes were made.');ids.add(x.id)}
 return data as CustomList[];
}
function write(profile:string,data:CustomList[]){localStorage.setItem(key(profile),JSON.stringify(data));window.dispatchEvent(new Event(CUSTOM_LISTS_EVENT))}
export function getCustomLists(profile:string){return read(profile)}
export function createCustomList(profile:string,name:string){const n=name.trim();if(!n||n.length>60)throw Error('Enter a name of up to 60 characters.');const lists=read(profile);if(lists.length>=20)throw Error('You can create up to 20 collections per profile.');if(lists.some(x=>x.name.toLocaleLowerCase()===n.toLocaleLowerCase()))throw Error('A collection with that name already exists.');const id=crypto.randomUUID();write(profile,[...lists,{id,name:n,items:[]}]);return id}
export function renameCustomList(profile:string,id:string,name:string){const n=name.trim();if(!n||n.length>60)throw Error('Enter a name of up to 60 characters.');const lists=read(profile),list=lists.find(x=>x.id===id);if(!list)throw Error('This collection no longer exists.');if(lists.some(x=>x.id!==id&&x.name.toLocaleLowerCase()===n.toLocaleLowerCase()))throw Error('A collection with that name already exists.');list.name=n;write(profile,lists)}
export function deleteCustomList(profile:string,id:string){const lists=read(profile);if(!lists.some(x=>x.id===id))throw Error('This collection no longer exists.');write(profile,lists.filter(x=>x.id!==id))}
export function addToCustomList(profile:string,id:string,items:string[]){const lists=read(profile),list=lists.find(x=>x.id===id);if(!list)throw Error('This collection no longer exists.');if(items.some(x=>!validId(x)))throw Error('Invalid saved item. No changes were made.');const ids=new Set(list.items),fresh=Array.from(new Set(items)).filter(x=>!ids.has(x));if(list.items.length+fresh.length>500)throw Error('This collection can hold up to 500 items. No changes were made.');if(fresh.length){list.items.push(...fresh);write(profile,lists)}return {added:fresh.length,existing:new Set(items).size-fresh.length}}
export function removeFromCustomList(profile:string,id:string,items:string[]){const lists=read(profile),list=lists.find(x=>x.id===id);if(!list)throw Error('This collection no longer exists.');const selected=new Set(items);const old=list.items.length;list.items=list.items.filter(x=>!selected.has(x));if(list.items.length!==old)write(profile,lists);return old-list.items.length}
