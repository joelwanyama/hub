"use client";
export type SportsFollows={matches:string[];leagues:string[]};
export const SPORTS_FOLLOWS_EVENT='hub:sports-follows';
const empty=():SportsFollows=>({matches:[],leagues:[]});
const key=(profile:string)=>`hub_sports_follows_v1_${profile}`;
export function readSportsFollows(profile:string):SportsFollows{try{const v=JSON.parse(localStorage.getItem(key(profile))||'null');return {matches:Array.isArray(v?.matches)?v.matches.filter((x:unknown)=>typeof x==='string').slice(0,100):[],leagues:Array.isArray(v?.leagues)?v.leagues.filter((x:unknown)=>typeof x==='string').slice(0,50):[]}}catch{return empty()}}
export function toggleSportsFollow(profile:string,type:'matches'|'leagues',value:string){const current=readSportsFollows(profile);const items=current[type];current[type]=items.includes(value)?items.filter(v=>v!==value):[...items,value].slice(-(type==='matches'?100:50));try{localStorage.setItem(key(profile),JSON.stringify(current));window.dispatchEvent(new Event(SPORTS_FOLLOWS_EVENT))}catch{}return current}
