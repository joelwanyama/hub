/** Research-only bootstrap. Pairing by name is a proposal, never proof of identity.
 * This module performs no storage writes or network calls. */
import {validateSyncCollections,type SyncCollection} from './syncCollectionModel';
type Portable={name:string;items:string[]};
export type Pairing={name:string;localId:string;local:SyncCollection;remote:Portable};
export type BootstrapChoice={localId:string;action:'link'|'separate';remoteName?:string};
const norm=(name:string)=>name.trim().toLocaleLowerCase('en-US');
// Validate through the same bounded model used for future reconciliation. Temporary
// UUIDs are deterministic within this invocation and never become real identities.
function validatePortable(input:Portable[]):Portable[]{
 if(!Array.isArray(input)||input.length>20)throw Error('Invalid portable collections.');
 return validateSyncCollections(input.map((c,i)=>({id:`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`,name:c?.name,items:c?.items}))).map(({name,items})=>({name,items}));
}
export function previewCollectionBootstrap(localInput:SyncCollection[],remoteInput:Portable[]){
 const local=validateSyncCollections(localInput),remote=validatePortable(remoteInput),byName=new Map(local.map(c=>[norm(c.name),c]));
 const pairings:Pairing[]=remote.flatMap(r=>{const l=byName.get(norm(r.name));return l?[{name:r.name,localId:l.id,local:l,remote:r}]:[]});
 return {local,remote,pairings};
}
/** Every same-name pair requires a decision. Separate copies require a distinct name.
 * Fresh identities come from an injected secure UUID generator; validate every result. */
export function resolveCollectionBootstrap(preview:ReturnType<typeof previewCollectionBootstrap>,choices:BootstrapChoice[],newId:()=>string){
 // Revalidate all input; callers cannot pass forged precomputed pairings.
 const current=previewCollectionBootstrap(preview.local,preview.remote);if(!Array.isArray(choices)||choices.length!==current.pairings.length||typeof newId!=='function')throw Error('Review every matching collection before continuing.');
 const pairs=new Map(current.pairings.map(p=>[p.localId,p])),decisions=new Map<string,BootstrapChoice>();
 for(const c of choices){if(!c||!pairs.has(c.localId)||decisions.has(c.localId)||(c.action!=='link'&&c.action!=='separate')||(c.action==='link'&&c.remoteName!==undefined)||(c.action==='separate'&&typeof c.remoteName!=='string'))throw Error('Invalid or stale pairing choice.');decisions.set(c.localId,c)}
 const result=current.local.map(c=>({...c,items:[...c.items]})),byName=new Map(result.map(c=>[norm(c.name),c]));
 for(const remote of current.remote){const target=byName.get(norm(remote.name));const decision=target?decisions.get(target.id):undefined;
  if(target&&decision?.action==='link'){target.items=[...new Set([...target.items,...remote.items])];continue}
  const name=target?decision?.remoteName:remote.name;if(typeof name!=='string')throw Error('Review every matching collection before continuing.');result.push({id:newId(),name,items:[...remote.items]});
 }
 // This rejects duplicate generated IDs, duplicate names, invalid names and any bounds
 // exceeded by the union, rather than discarding references or silently merging records.
 return validateSyncCollections(result);
}
