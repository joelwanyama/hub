// Short-lived UI context only. Saved items themselves remain in profile-local storage.
import type {PlanFilter} from '@/lib/watchPlan';
type Context={profile:string;group:string;search:string;planFilter:PlanFilter;sort:'saved'|'title';limit:number;scrollY:number;savedAt:number};
const entries=new Map<string,Context>(),ttl=15*60*1000;
export function readListContext(profile:string){const v=entries.get(profile);if(!v)return null;if(Date.now()-v.savedAt>ttl){entries.delete(profile);return null}return v}
export function saveListContext(context:Omit<Context,'savedAt'>){entries.delete(context.profile);entries.set(context.profile,{...context,savedAt:Date.now()});while(entries.size>6){const first=entries.keys().next().value;if(first===undefined)break;entries.delete(first)}}
export function clearListContext(profile:string){entries.delete(profile)}
