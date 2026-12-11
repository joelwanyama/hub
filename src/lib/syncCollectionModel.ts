/** Research-only collection reconciliation. Not connected to the deployed transfer format.
 * Identity is a stable UUID, never a name or a local array position. This pure model does
 * not read or write profile data. Callers must authenticate snapshots and guard their base. */
export type SyncCollection={id:string;name:string;items:string[]};
export type CollectionConflict={key:string;id:string;kind:'delete-edit'|'name'|'identity-collision';base:SyncCollection|null;local:SyncCollection|null;remote:SyncCollection|null};
export type CollectionDecision={key:string;choice:'local'|'remote'};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const title=/^tmdb-(?:movie|tv|anime)-[1-9]\d{0,9}$/;
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);
const normalizedName=(name:string)=>name.trim().toLocaleLowerCase('en-US');
function canonical(c:SyncCollection):SyncCollection{return {id:c.id,name:c.name,items:[...c.items].sort()}}
export function validateSyncCollections(input:SyncCollection[]):SyncCollection[]{
 if(!Array.isArray(input)||input.length>20)throw Error('Invalid collection snapshot.');
 const ids=new Set<string>(),names=new Set<string>();
 return input.map(c=>{
  if(!c||typeof c!=='object'||!uuid.test(c.id)||ids.has(c.id)||typeof c.name!=='string'||c.name!==c.name.trim()||!c.name||c.name.length>60||/[\u0000-\u001f\u007f]/.test(c.name)||!Array.isArray(c.items)||c.items.length>500||c.items.some(id=>typeof id!=='string'||!title.test(id))||new Set(c.items).size!==c.items.length)throw Error('Invalid collection snapshot.');
  const name=normalizedName(c.name);if(names.has(name))throw Error('Duplicate collection name.');ids.add(c.id);names.add(name);return canonical(c);
 }).sort((a,b)=>a.id.localeCompare(b.id));
}
export function compareCollections(baseInput:SyncCollection[],localInput:SyncCollection[],remoteInput:SyncCollection[],decisions:CollectionDecision[]=[]){
 const base=validateSyncCollections(baseInput),local=validateSyncCollections(localInput),remote=validateSyncCollections(remoteInput);
 if(!Array.isArray(decisions)||decisions.length>60)throw Error('Invalid conflict choices.');
 const choices=new Map<string,'local'|'remote'>();for(const d of decisions){if(!d||typeof d.key!=='string'||(d.choice!=='local'&&d.choice!=='remote')||choices.has(d.key))throw Error('Invalid conflict choices.');choices.set(d.key,d.choice)}
 const map=(items:SyncCollection[])=>new Map(items.map(c=>[c.id,c]));const bm=map(base),lm=map(local),rm=map(remote),ids=[...new Set([...bm.keys(),...lm.keys(),...rm.keys()])].sort();
 const conflicts:CollectionConflict[]=[],result:SyncCollection[]=[],used=new Set<string>();
 function conflict(id:string,kind:CollectionConflict['kind'],b:SyncCollection|null,l:SyncCollection|null,r:SyncCollection|null){const key=`${kind}:${id}`;conflicts.push({key,id,kind,base:b,local:l,remote:r});const choice=choices.get(key);if(choice){used.add(key);return choice==='local'?l:r}return undefined}
 for(const id of ids){const b=bm.get(id)||null,l=lm.get(id)||null,r=rm.get(id)||null;let selected:SyncCollection|null|undefined;
  if(eq(l,r))selected=l;
  else if(eq(l,b))selected=r;
  else if(eq(r,b))selected=l;
  else if(!b)selected=conflict(id,'identity-collision',b,l,r);
  else if(!l||!r)selected=conflict(id,'delete-edit',b,l,r);
  else {
   let name:string|undefined;
   if(l.name===r.name)name=l.name;else if(l.name===b.name)name=r.name;else if(r.name===b.name)name=l.name;else {const chosen=conflict(id,'name',b,l,r);name=chosen?.name}
   const bs=new Set(b.items),ls=new Set(l.items),rs=new Set(r.items),items:string[]=[];
   for(const item of [...new Set([...bs,...ls,...rs])].sort()){const bv=bs.has(item),lv=ls.has(item),rv=rs.has(item);if(lv===rv?lv:lv===bv?rv:lv)items.push(item)}
   if(name!==undefined)selected={id,name,items};
  }
  if(selected)result.push(selected);
 }
 if([...choices.keys()].some(k=>!used.has(k)))throw Error('A conflict choice is stale or not applicable.');
 const unresolved=conflicts.filter(c=>!choices.has(c.key));
 // A partial result is never exposed as an applicable snapshot.
 if(unresolved.length)return {conflicts,unresolved,snapshot:null};
 // Detect limits and same-name collisions caused by independent creations/renames.
 return {conflicts,unresolved,snapshot:validateSyncCollections(result)};
}
