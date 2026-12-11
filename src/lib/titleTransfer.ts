"use client";
import type {DiscoverItem} from '@/app/api/discover/route';
import {MY_LIST_CHANGED_EVENT} from '@/lib/myList';

// A deliberately narrow, portable format: no provider URLs, tokens, history or profiles.
const key=(profile:string)=>`hub_discover_mylist_v1_${profile}`;
const idPattern=/^tmdb-(movie|tv|anime)-(\d{1,10})$/;
type PortableTitle={id:string;title:string;poster:string};
type Transfer={format:'hub-saved-titles';version:1;titles:PortableTitle[]};
const poster=(url:unknown)=>typeof url==='string'&&/^https:\/\/image\.tmdb\.org\/t\/p\/(?:w\d+|original)\/[a-zA-Z0-9_.-]+$/.test(url)?url:'';
function clean(value:unknown):PortableTitle|null {
 if(!value||typeof value!=='object')return null;
 const x=value as Record<string,unknown>;
 if(typeof x.id!=='string'||!idPattern.test(x.id)||typeof x.title!=='string'||!x.title.trim()||x.title.length>160)return null;
 return {id:x.id,title:x.title.trim(),poster:poster(x.poster)};
}
function playable(x:PortableTitle):DiscoverItem {
 const [,type,id]=idPattern.exec(x.id)!;
 const url=type==='movie'?`https://vidsrc.to/embed/movie/${id}`:`https://vidsrc.to/embed/tv/${id}/1/1`;
 return {id:x.id,kind:'video',format:'video',title:x.title,creator:type==='movie'?'Film':type==='anime'?'Japanese animation · TV':'Series',thumbnailUrl:x.poster,durationLabel:type==='movie'?'film':type==='anime'?'anime':'series',viewCount:'',embedUrl:url,watchUrl:url};
}
function read(profile:string):DiscoverItem[] {
 const raw=localStorage.getItem(key(profile));
 if(raw===null){if(localStorage.getItem('hub_discover_mylist_v1')&&!localStorage.getItem('hub_list_migrated_v1'))throw Error('Open My List on this profile first to finish migrating older saved items.');return []}
 const data:unknown=JSON.parse(raw);
 if(!Array.isArray(data))throw Error('Current My List could not be read. No changes were made.');
 return data;
}
export function exportTitles(profile:string):{data:Transfer;skipped:number} {
 const all=read(profile), seen=new Set<string>(),titles:PortableTitle[]=[];
 for(const item of all){const x=clean({id:item?.id,title:item?.title,poster:item?.thumbnailUrl});if(x&&!seen.has(x.id)){seen.add(x.id);titles.push(x)}}
 if(titles.length>1000)throw Error('This list is too large to export.');
 return {data:{format:'hub-saved-titles',version:1,titles},skipped:all.length-titles.length};
}
export function parseTitles(text:string):Transfer {
 if(text.length>300000)throw Error('File is too large.');
 let data:unknown;try{data=JSON.parse(text)}catch{throw Error('This is not a valid Hub saved-titles file.')}
 if(!data||typeof data!=='object')throw Error('This is not a valid Hub saved-titles file.');
 const x=data as Record<string,unknown>;
 if(x.format!=='hub-saved-titles'||x.version!==1||!Array.isArray(x.titles)||x.titles.length>1000)throw Error('Unsupported or invalid Hub saved-titles file.');
 const seen=new Set<string>();const titles:PortableTitle[]=[];
 for(const item of x.titles){const t=clean(item);if(!t||seen.has(t.id))throw Error('The file contains invalid or duplicate titles. No changes were made.');seen.add(t.id);titles.push(t)}
 return {format:'hub-saved-titles',version:1,titles};
}
export function importTitles(profile:string,data:Transfer):{added:number;existing:number} {
 // Revalidate at the write boundary, and read the latest list only when confirmed.
 const validated=parseTitles(JSON.stringify(data));const current=read(profile);
 const ids=new Set(current.map(x=>x?.id));const added=validated.titles.filter(x=>!ids.has(x.id));
 if(added.length){localStorage.setItem(key(profile),JSON.stringify([...current,...added.map(playable)]));window.dispatchEvent(new Event(MY_LIST_CHANGED_EVENT))}
 return {added:added.length,existing:validated.titles.length-added.length};
}
