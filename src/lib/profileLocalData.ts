"use client";
import {clearListContext} from '@/lib/listReturn';
import {clearLiveSnapshots} from '@/lib/liveReturn';
import {clearBrowseSnapshots} from '@/lib/browseReturn';
import {clearAllNativeProgress} from '@/lib/nativeProgress';

/** Remove only keys owned by this profile; never delete other profiles or device-wide settings. */
export function removeProfileLocalData(profile:string){
 clearBrowseSnapshots(profile);
 clearLiveSnapshots(profile);
 clearListContext(profile);
 clearAllNativeProgress(profile); // Prevent a still-mounted native player from recreating its position.
 const exact=new Set([
  `hub_history_v1_${profile}`,`hub_history_paused_v1_${profile}`,`hub_discover_mylist_v1_${profile}`,`hub_taste_v1_${profile}`,
  `hub_music_asked_v1_${profile}`,`hub_native_progress_v1_${profile}`,`hub_data_saver_${profile}`,
  `hub_sync_checkpoint_v1_${profile}`,`hub_sync_checkpoint_v1_${profile}_collections`,`hub_sync_checkpoint_v1_${profile}_unified`,`hub_sync_pending_v1_${profile}`,`hub_sync_safety_v1_${profile}`,`hub_watch_plan_v1_${profile}`,`hub_custom_lists_v1_${profile}`,`hub_content_alerts_${profile}`,`hub_alert_seen_${profile}`,`hub_sports_follows_v1_${profile}`,`hub_sports_seen_v1_${profile}`
 ]);
 const prefixes=[`hub_sources_${profile}_`,`hub_episode_v1_${profile}_`];
 try{for(const key of Object.keys(localStorage))if(exact.has(key)||prefixes.some(prefix=>key.startsWith(prefix)))localStorage.removeItem(key)}catch{/* Storage may be unavailable; profile removal can still proceed. */}
}
