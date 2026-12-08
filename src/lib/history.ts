"use client";
import type {DiscoverItem} from '@/app/api/discover/route';
const key=(profile:string)=>`hub_history_v1_${profile}`;
export const HISTORY_EVENT='hub:history';
export function historyFor(profile:string):DiscoverItem[]{try{const v=JSON.parse(localStorage.getItem(key(profile))||'[]');return Array.isArray(v)?v:[]}catch{return []}}
export function recordHistory(profile:string,item:DiscoverItem){try{localStorage.setItem(key(profile),JSON.stringify([item,...historyFor(profile).filter(x=>x.id!==item.id)].slice(0,200)));window.dispatchEvent(new Event(HISTORY_EVENT))}catch{}}
export function removeHistory(profile:string,id:string){try{localStorage.setItem(key(profile),JSON.stringify(historyFor(profile).filter(x=>x.id!==id)));window.dispatchEvent(new Event(HISTORY_EVENT))}catch{}}
export function categoryOf(item:DiscoverItem){if(item.id.startsWith('stem-'))return 'STEM Education';if(item.id.startsWith('natgeo-'))return 'National Geographic';if(item.id.startsWith('wrestling-'))return 'Wrestling';if(item.id.startsWith('kids-'))return 'Kids';if(item.id.startsWith('sports-'))return 'Matches';if(item.id.startsWith('livetv-'))return 'Live TV';if(item.id.startsWith('anilist-'))return 'Anime';if(item.id.startsWith('tmdb-movie-'))return 'Films';if(item.id.startsWith('tmdb-tv-'))return 'Series';if(item.format==='playlist')return 'Playlists';if(item.format==='podcast')return 'Podcasts';if(item.format==='mix')return 'DJ Mixes';return 'Music & Videos'}
