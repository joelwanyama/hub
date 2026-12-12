"use client";
export type SportsFollows={matches:string[];leagues:string[]};
export const SPORTS_FOLLOWS_EVENT='hub:sports-follows';
const empty=():SportsFollows=>({matches:[],leagues:[]});
const key=(profile:string)=>`hub_sports_follows_v1_${profile}`;
// Edits and server sync must not turn corrupt or inaccessible data into an empty list.
export function readSportsFollowsForEdit(profile:string):SportsFollows{
 let raw:string|null;try{raw=localStorage.getItem(key(profile))}catch{throw Error('Could not read followed sports on this device.')}
 if(raw===null)return empty();
 try{const v=JSON.parse(raw);if(!v||typeof v!=='object'||!Array.isArray(v.matches)||!Array.isArray(v.leagues)||v.matches.length>100||v.leagues.length>50||!v.matches.every((x:unknown)=>typeof x==='string')||!v.leagues.every((x:unknown)=>typeof x==='string'))throw Error();return {matches:v.matches,leagues:v.leagues}}catch{throw Error('Followed sports data is unreadable. Your existing data was not changed.')}
}
export function readSportsFollows(profile:string):SportsFollows{try{return readSportsFollowsForEdit(profile)}catch{return empty()}}
export function toggleSportsFollow(profile:string,type:'matches'|'leagues',value:string){const current=readSportsFollowsForEdit(profile);const items=current[type];if(!items.includes(value)&&items.length>=(type==='matches'?100:50))throw Error(`You can follow up to ${type==='matches'?100:50} ${type==='matches'?'matches':'competitions'}. Unfollow one before adding another.`);current[type]=items.includes(value)?items.filter(v=>v!==value):[...items,value];try{localStorage.setItem(key(profile),JSON.stringify(current))}catch{throw Error('Could not save followed sports. Your changes were not saved.')}window.dispatchEvent(new Event(SPORTS_FOLLOWS_EVENT));return current}
