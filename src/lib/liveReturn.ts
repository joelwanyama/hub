import type {Channel} from '@/lib/liveChannels';

// Session memory only; a reload clears it. Separate sports and Live TV contexts.
export type LiveSnapshot={profile:string;sportsOnly:boolean;view:'browse'|'saved';country:string;category:string;search:string;sort:string;items:Channel[];limits:Record<string,number>;scrollY:number;savedAt:number};
const entries=new Map<string,LiveSnapshot>();
const key=(profile:string,sportsOnly:boolean)=>JSON.stringify([profile,sportsOnly]);
const ttl=15*60*1000;
export function readLiveSnapshot(profile:string,sportsOnly:boolean){const k=key(profile,sportsOnly),s=entries.get(k);if(!s)return null;if(Date.now()-s.savedAt>ttl){entries.delete(k);return null}return s}
export function saveLiveSnapshot(s:Omit<LiveSnapshot,'savedAt'>){const k=key(s.profile,s.sportsOnly);entries.delete(k);entries.set(k,{...s,savedAt:Date.now()});while(entries.size>6){const oldest=entries.keys().next().value;if(oldest===undefined)break;entries.delete(oldest)}}
export function clearLiveSnapshot(profile:string,sportsOnly:boolean){entries.delete(key(profile,sportsOnly))}
export function clearLiveSnapshots(profile:string){for(const [k,s] of entries)if(s.profile===profile)entries.delete(k)}
