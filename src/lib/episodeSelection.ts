"use client";
// This is a selected episode, not a record of playback progress.
export type EpisodeSelection={season:number;episode:number};
export function readEpisodeSelection(profile:string,id:string):EpisodeSelection {
  try {
    const value=JSON.parse(localStorage.getItem(`hub_episode_v1_${profile}_${id}`)||'null');
    if(Number.isInteger(value?.season)&&value.season>=1&&value.season<=999&&Number.isInteger(value?.episode)&&value.episode>=1&&value.episode<=10000)return {season:value.season,episode:value.episode};
  } catch { /* Missing, unavailable or invalid storage falls back to first episode. */ }
  return {season:1,episode:1};
}
export function writeEpisodeSelection(profile:string,id:string,selection:EpisodeSelection) {
  try{localStorage.setItem(`hub_episode_v1_${profile}_${id}`,JSON.stringify(selection))}catch{/* Player still works without device storage. */}
}
