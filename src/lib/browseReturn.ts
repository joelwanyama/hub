import type {EntertainmentItem} from '@/app/api/entertainment/route';

// Short-lived in-memory context. Never stored in URLs, localStorage or sent elsewhere.
export type BrowseSnapshot={profile:string;category:string;filter:string;year:string;origin:string;language:string;items:EntertainmentItem[];page:number;hasMore:boolean;limitReached:boolean;note:string;scrollY:number;savedAt:number};
const snapshots=new Map<string,BrowseSnapshot>();
const key=(profile:string,category:string)=>JSON.stringify([profile,category]);
const TTL=15*60*1000;
export function readBrowseSnapshot(profile:string,category:string):BrowseSnapshot|null{
 const k=key(profile,category),value=snapshots.get(k);
 if(!value)return null;
 if(Date.now()-value.savedAt>TTL){snapshots.delete(k);return null}
 return value;
}
export function saveBrowseSnapshot(value:Omit<BrowseSnapshot,'savedAt'>){
 const k=key(value.profile,value.category);snapshots.delete(k);snapshots.set(k,{...value,savedAt:Date.now()});
 while(snapshots.size>6){const oldest=snapshots.keys().next().value;if(oldest===undefined)break;snapshots.delete(oldest)}
}
export function clearBrowseSnapshot(profile:string,category:string){snapshots.delete(key(profile,category))}
export function clearBrowseSnapshots(profile:string){for(const [k,v] of snapshots)if(v.profile===profile)snapshots.delete(k)}
