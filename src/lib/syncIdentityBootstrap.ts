/** Identity-aware local bootstrap. Names propose matches, never establish identity. */
import {validateSyncCollections,type SyncCollection} from '@/lib/syncCollectionModel';
import type {IdentityAdoption} from '@/lib/syncCollectionStorage';
const norm=(s:string)=>s.trim().toLocaleLowerCase('en-US');
export type IdentityChoice={localId:string;remoteId:string;action:'link'|'separate';remoteName?:string};
export function previewIdentityBootstrap(localInput:SyncCollection[],remoteInput:SyncCollection[]){
 const local=validateSyncCollections(localInput),remote=validateSyncCollections(remoteInput),sameId=new Map(local.map(c=>[c.id,c])),names=new Map(local.map(c=>[norm(c.name),c]));
 for(const r of remote){const match=sameId.get(r.id);if(match&&JSON.stringify(match)!==JSON.stringify(r))throw Error('The same collection identity has different data without a common checkpoint. Review manually.');}
 const pairs=remote.flatMap(r=>{if(sameId.has(r.id))return [];const l=names.get(norm(r.name));return l?[{local:l,remote:r}]:[]});return {local,remote,pairs};
}
export function resolveIdentityBootstrap(input:ReturnType<typeof previewIdentityBootstrap>,choices:IdentityChoice[]){
 const p=previewIdentityBootstrap(input.local,input.remote);if(!Array.isArray(choices)||choices.length!==p.pairs.length)throw Error('Review every same-name collection before continuing.');const pairs=new Map(p.pairs.map(x=>[x.local.id,x])),seen=new Set<string>();
 for(const c of choices){const pair=pairs.get(c?.localId);if(!pair||pair.remote.id!==c.remoteId||seen.has(c.localId)||(c.action!=='link'&&c.action!=='separate')||(c.action==='link'&&c.remoteName!==undefined)||(c.action==='separate'&&typeof c.remoteName!=='string'))throw Error('A collection pairing choice is invalid or stale.');seen.add(c.localId)}
 const byLocal=new Map(choices.map(c=>[c.localId,c])),localById=new Map(p.local.map(x=>[x.id,x])),remoteById=new Map(p.remote.map(x=>[x.id,x])),result:SyncCollection[]=[],adoptions:IdentityAdoption[]=[];
 for(const l of p.local){const choice=byLocal.get(l.id),same=remoteById.get(l.id);if(choice?.action==='link'){const r=remoteById.get(choice.remoteId)!;result.push({id:r.id,name:l.name,items:[...new Set([...l.items,...r.items])]});adoptions.push({localId:l.id,sharedId:r.id})}else{result.push(l);if(same)remoteById.delete(l.id)}}
 for(const r of p.remote){if(localById.has(r.id)||choices.some(c=>c.remoteId===r.id&&c.action==='link'))continue;const choice=choices.find(c=>c.remoteId===r.id);result.push({...r,name:choice?.action==='separate'?choice.remoteName!:r.name})}
 return {collections:validateSyncCollections(result),adoptions};
}
