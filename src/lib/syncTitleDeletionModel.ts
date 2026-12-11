/** Isolated deletion planner, not wired to profile storage or encrypted snapshots.
 * Every dependency that could be lost must be represented before use in a real sync. */
export type TitleState={id:string;label:'want'|'watching'|'finished'|null;episode:{season:number;episode:number}|null;collections:string[]};
export type TitleDeletionConflict={id:string;deletedBy:'local'|'remote';base:TitleState;survivor:TitleState};
export type TitleDeletionChoice={id:string;keep:'local'|'remote'};
const title=/^tmdb-(?:movie|tv|anime)-[1-9]\d{0,9}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
function validate(data:TitleState[]){
 if(!Array.isArray(data)||data.length>1000)throw Error('Invalid title snapshot.');const ids=new Set<string>();return data.map(v=>{
  if(!v||typeof v!=='object'||typeof v.id!=='string'||!title.test(v.id)||ids.has(v.id)||!['want','watching','finished',null].includes(v.label)||!Array.isArray(v.collections)||v.collections.length>20||v.collections.some(id=>typeof id!=='string'||!uuid.test(id))||new Set(v.collections).size!==v.collections.length)throw Error('Invalid title snapshot.');
  if(v.episode!==null&&(!v.episode||typeof v.episode!=='object'||Object.keys(v.episode).length!==2||!Number.isInteger(v.episode.season)||v.episode.season<1||v.episode.season>999||!Number.isInteger(v.episode.episode)||v.episode.episode<1||v.episode.episode>10000||v.id.startsWith('tmdb-movie-')))throw Error('Invalid title snapshot.');
  ids.add(v.id);return {id:v.id,label:v.label,episode:v.episode?{season:v.episode.season,episode:v.episode.episode}:null,collections:[...v.collections].sort()};
 });
}
export function planTitleDeletions(baseInput:TitleState[],localInput:TitleState[],remoteInput:TitleState[],choices:TitleDeletionChoice[]=[]){
 const bm=new Map(validate(baseInput).map(v=>[v.id,v])),lm=new Map(validate(localInput).map(v=>[v.id,v])),rm=new Map(validate(remoteInput).map(v=>[v.id,v]));if(!Array.isArray(choices)||choices.length>1000)throw Error('Invalid deletion choices.');
 const decisions=new Map<string,'local'|'remote'>();for(const c of choices){if(!c||typeof c.id!=='string'||!title.test(c.id)||(c.keep!=='local'&&c.keep!=='remote')||decisions.has(c.id))throw Error('Invalid deletion choices.');decisions.set(c.id,c.keep)}
 const conflicts:TitleDeletionConflict[]=[],ids=[...new Set([...bm.keys(),...lm.keys(),...rm.keys()])].sort(),result:string[]=[],used=new Set<string>();
 for(const id of ids){const b=bm.get(id),l=lm.get(id),r=rm.get(id);let keep:boolean;
  if(!b)keep=!!l||!!r;else if(!l&&!r)keep=false;else if(l&&r)keep=true;else {const survivor=(l||r)!,deletedBy=l?'remote':'local';if(JSON.stringify(b)===JSON.stringify(survivor))keep=false;else{conflicts.push({id,deletedBy,base:b,survivor});const choice=decisions.get(id);if(choice){used.add(id);keep=choice==='local'?!!l:!!r}else keep=false}}
  if(keep)result.push(id);
 }
 if([...decisions.keys()].some(id=>!used.has(id)))throw Error('A deletion choice is stale or not applicable.');const unresolved=conflicts.filter(c=>!decisions.has(c.id));return {conflicts,unresolved,titleIds:unresolved.length?null:result};
}
