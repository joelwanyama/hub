"use client";
// This is a manually selected episode, not a record of playback progress.
export type EpisodeSelection={season:number;episode:number};
export const EPISODE_SELECTION_EVENT='hub:episode-selection-changed';
const key=(profile:string,id:string)=>`hub_episode_v1_${profile}_${id}`;
function valid(value:unknown):value is EpisodeSelection{if(!value||typeof value!=='object')return false;const v=value as EpisodeSelection;return Number.isInteger(v.season)&&v.season>=1&&v.season<=999&&Number.isInteger(v.episode)&&v.episode>=1&&v.episode<=10000}
/** Strict read for editing: malformed data and unavailable storage must not be overwritten. */
export function readEpisodeSelectionForEdit(profile:string,id:string):EpisodeSelection|null{
 const raw=localStorage.getItem(key(profile,id));if(raw===null)return null;
 let value:unknown;try{value=JSON.parse(raw)}catch{throw Error('Saved episode selection could not be read. No changes were made.')}
 if(!valid(value))throw Error('Saved episode selection could not be read. No changes were made.');return {season:value.season,episode:value.episode};
}
export function readEpisodeSelection(profile:string,id:string):EpisodeSelection {
 try{return readEpisodeSelectionForEdit(profile,id)||{season:1,episode:1}}catch{return {season:1,episode:1}}
}
/** Strict mutation used by the episode tracker; legacy player callers remain best-effort. */
export function saveEpisodeSelection(profile:string,id:string,selection:EpisodeSelection){
 if(!valid(selection))throw Error('Use a season from 1 to 999 and an episode from 1 to 10000.');
 readEpisodeSelectionForEdit(profile,id);
 localStorage.setItem(key(profile,id),JSON.stringify(selection));window.dispatchEvent(new Event(EPISODE_SELECTION_EVENT));
}
export function clearEpisodeSelection(profile:string,id:string){readEpisodeSelectionForEdit(profile,id);localStorage.removeItem(key(profile,id));window.dispatchEvent(new Event(EPISODE_SELECTION_EVENT))}
export function resetUnreadableEpisodeSelection(profile:string,id:string){
 const raw=localStorage.getItem(key(profile,id));if(raw===null)throw Error('Selection already cleared.');
 try{readEpisodeSelectionForEdit(profile,id)}catch{localStorage.removeItem(key(profile,id));window.dispatchEvent(new Event(EPISODE_SELECTION_EVENT));return}
 throw Error('Selection changed and is now readable. Review it before clearing.');
}
export function writeEpisodeSelection(profile:string,id:string,selection:EpisodeSelection) {
 try{saveEpisodeSelection(profile,id,selection)}catch{/* Player still works without device storage. */}
}
