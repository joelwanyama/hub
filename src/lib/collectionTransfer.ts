"use client";
import {getCustomLists,mergePortableCollections} from '@/lib/customLists';
import {readSavedListForEdit} from '@/lib/myList';

// Names and TMDB IDs only: never transport stream URLs, tokens, accounts, profiles or history.
type PortableCollection={name:string;items:string[]};
type Transfer={format:'hub-collections';version:1;collections:PortableCollection[]};
const supported=/^tmdb-(movie|tv|anime)-\d{1,10}$/;
export function parseCollectionTransfer(text:string):Transfer{
 if(text.length>300000)throw Error('File is too large.');
 let raw:unknown;try{raw=JSON.parse(text)}catch{throw Error('This is not a valid Hub collections file.')}
 if(!raw||typeof raw!=='object')throw Error('This is not a valid Hub collections file.');
 const data=raw as Record<string,unknown>;
 if(data.format!=='hub-collections'||data.version!==1||!Array.isArray(data.collections)||data.collections.length>20)throw Error('Unsupported or invalid Hub collections file.');
 const names=new Set<string>(),collections:PortableCollection[]=[];
 for(const value of data.collections){
  if(!value||typeof value!=='object')throw Error('Invalid collection. No changes were made.');
  const c=value as Record<string,unknown>;
  if(typeof c.name!=='string'||!c.name.trim()||c.name.length>60||/[\u0000-\u001f\u007f]/.test(c.name)||!Array.isArray(c.items)||c.items.length>500)throw Error('Invalid collection. No changes were made.');
  const name=c.name.trim(),key=name.toLocaleLowerCase();if(names.has(key))throw Error('Duplicate collection names. No changes were made.');names.add(key);
  const ids=new Set<string>();for(const id of c.items){if(typeof id!=='string'||!supported.test(id)||ids.has(id))throw Error('Invalid or duplicate title reference. No changes were made.');ids.add(id)}
  collections.push({name,items:[...ids]});
 }
 return {format:'hub-collections',version:1,collections};
}
export function exportCollectionTransfer(profile:string){
 const collections=getCustomLists(profile),saved=new Set(readSavedListForEdit(profile).map(item=>item.id));let skipped=0;
 const clean=collections.map(c=>({name:c.name,items:c.items.filter(id=>{const ok=supported.test(id)&&saved.has(id);if(!ok)skipped++;return ok})}));
 // Apply the same rules to local content as imported files.
 return {data:parseCollectionTransfer(JSON.stringify({format:'hub-collections',version:1,collections:clean})),skipped};
}
export function importCollectionTransfer(profile:string,data:Transfer){
 const validated=parseCollectionTransfer(JSON.stringify(data));
 const saved=new Set(readSavedListForEdit(profile).map(item=>item.id));
 return mergePortableCollections(profile,validated.collections,saved);
}
