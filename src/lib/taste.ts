"use client";
import type {UserTaste} from '@/components/SpotifyTasteModal';
const legacy='hub_taste_v1', marker='hub_taste_migrated_v1';
export function readTaste(profile:string):UserTaste|null{try{let value=localStorage.getItem(`${legacy}_${profile}`);if(!value&&!localStorage.getItem(marker)){const old=localStorage.getItem(legacy);if(old){localStorage.setItem(`${legacy}_${profile}`,old);localStorage.setItem(marker,profile);value=old}}if(!value)return null;const t=JSON.parse(value);return Array.isArray(t.genres)&&Array.isArray(t.artists)?t:null}catch{return null}}
export function writeTaste(profile:string,taste:UserTaste):boolean{try{localStorage.setItem(`${legacy}_${profile}`,JSON.stringify(taste));window.dispatchEvent(new Event('hub:taste-changed'));return true}catch{return false}}
