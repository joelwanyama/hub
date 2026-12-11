"use client";
import {makeBundleWithEpisodes,parseBundle,importBundle,encryptBundle,type Bundle} from '@/lib/encryptedTransfer';
import {previewReconcile,orphanSelections} from '@/lib/syncReconcile';
import {readWatchPlan,setWatchPlan,type PlanStatus} from '@/lib/watchPlan';
import {readEpisodeSelectionForEdit,saveEpisodeSelection,clearEpisodeSelection,type EpisodeSelection} from '@/lib/episodeSelection';
import {loadCheckpoint,readCheckpoint,type Checkpoint} from '@/lib/syncCheckpoint';
import {readSavedListForEdit,removeSavedItems} from '@/lib/myList';
import {checkRemote,uploadEncryptedWithReceipt,type SyncCredentials,type Receipt} from '@/lib/syncLab';
import type {SyncCollection} from '@/lib/syncCollectionModel';

type Value=PlanStatus|EpisodeSelection|null;
type Change={id:string;title:string;kind:'label'|'episode';before:Value;after:Value};
type Conflict={id:string;title:string;kind:'label'|'episode';base:Value;local:Value;remote:Value};
const same=(a:Value,b:Value)=>JSON.stringify(a)===JSON.stringify(b);
const ep=(bundle:Bundle,id:string)=>bundle.version===2?bundle.episodes[id]||null:null;
const label=(bundle:Bundle,id:string)=>bundle.labels[id]||null;
// Compare only portable title data and all represented dependencies. A title deletion
// is automatic only when the surviving side still matches the common checkpoint.
function titleFingerprint(bundle:Bundle,id:string,collections?:SyncCollection[]){const title=bundle.titles.titles.find(t=>t.id===id);if(!title)return null;return JSON.stringify({title,label:label(bundle,id),episode:ep(bundle,id),collections:collections?collections.filter(c=>c.items.includes(id)).map(c=>c.id).sort():bundle.collections.collections.filter(c=>c.items.includes(id)).map(c=>c.name).sort()})}
function checkLineage(base:Checkpoint,remote:Receipt){if(base.epoch!==remote.epoch||remote.sequence<base.sequence||(remote.sequence===base.sequence&&remote.revision!==base.revision))throw Error('The lab copy was reset or its history is inconsistent. Do not use this checkpoint; compare without it.');}
/** Three-way manual labels, episode choices and unambiguous saved-title removals.
 * Collection deletions and renames remain additive, deliberately. */
export async function previewThreeWay(profile:string,c:SyncCredentials,remote:Receipt&{encrypted:string}){
 const {record,bundle:base}=await loadCheckpoint(profile,c);const remoteBundle=parseBundle(await (await import('@/lib/encryptedTransfer')).decryptBundle(remote.encrypted,c.recoveryKey));return buildThreeWayPreview(profile,base,remoteBundle,record,remote);
}
/** Shared comparison for the separately encrypted unified lab format. */
export function buildThreeWayPreview(profile:string,baseInput:Bundle,remoteInput:Bundle,record:Checkpoint,remote:Receipt,identities?:{base:SyncCollection[];local:SyncCollection[];remote:SyncCollection[]}){
 const base=parseBundle(baseInput),remoteBundle=parseBundle(remoteInput);checkLineage(record,remote);
 const local=makeBundleWithEpisodes(profile).bundle,merged=previewReconcile(profile,remoteBundle);if(merged.bundle.version!==2)throw Error('Unsupported merge.');
 const baseIds=new Set(base.titles.titles.map(x=>x.id)),localIds=new Set(local.titles.titles.map(x=>x.id)),remoteIds=new Set(remoteBundle.titles.titles.map(x=>x.id));
 const titleRemovals:{id:string;title:string;deletedBy:'local'|'remote'}[]=[],titleConflicts:{id:string;title:string;deletedBy:'local'|'remote';changed:string[]}[]=[];
 for(const id of baseIds){const l=localIds.has(id),r=remoteIds.has(id);if(l===r)continue;const deletedBy=l?'remote':'local',survivor=l?local:remoteBundle,title=survivor.titles.titles.find(t=>t.id===id)!;const baseCollections=identities?.base,survivorCollections=l?identities?.local:identities?.remote;if(titleFingerprint(base,id,baseCollections)===titleFingerprint(survivor,id,survivorCollections))titleRemovals.push({id,title:title.title,deletedBy});else{const changed:string[]=[];if(JSON.stringify(base.titles.titles.find(t=>t.id===id))!==JSON.stringify(title))changed.push('title details');if(!same(label(base,id),label(survivor,id)))changed.push('watch label');if(!same(ep(base,id),ep(survivor,id)))changed.push('episode selection');const memberships=(b:Bundle,cs?:SyncCollection[])=>cs?cs.filter(c=>c.items.includes(id)).map(c=>c.id).sort():b.collections.collections.filter(c=>c.items.includes(id)).map(c=>c.name).sort();if(JSON.stringify(memberships(base,baseCollections))!==JSON.stringify(memberships(survivor,survivorCollections)))changed.push('collection membership');titleConflicts.push({id,title:title.title,deletedBy,changed})}}
 const removedIds=new Set(titleRemovals.map(x=>x.id));
 // Refuse a destructive operation against duplicate local IDs; portable export collapses them.
 const localSaved=readSavedListForEdit(profile),localSavedBefore=JSON.stringify(localSaved),watchPlanBefore=JSON.stringify(readWatchPlan(profile));for(const removal of titleRemovals)if(removal.deletedBy==='remote'&&localSaved.filter(x=>x.id===removal.id).length!==1)throw Error('This device has duplicate saved title IDs. No changes were made.');
 const labels={...merged.bundle.labels},episodes={...merged.bundle.episodes},changes:Change[]=[],conflicts:Conflict[]=[];for(const id of removedIds){delete labels[id];delete episodes[id]}
 // When importing an unsaved title, hidden local labels/episode choices can reappear.
 // Surface differing remote values rather than silently replacing either side.
 const hiddenPlan=JSON.parse(watchPlanBefore) as Record<string,PlanStatus>;
 for(const title of merged.bundle.titles.titles){const id=title.id;if(removedIds.has(id)||localIds.has(id)||!remoteIds.has(id))continue;const hidden=hiddenPlan[id]||null,remoteLabel=label(remoteBundle,id);if(hidden){labels[id]=hidden;if(!same(hidden,remoteLabel))conflicts.push({id,title:title.title,kind:'label',base:null,local:hidden,remote:remoteLabel})}
  if(/^tmdb-(?:tv|anime)-[1-9]\d{0,9}$/.test(id)){const hiddenEpisode=readEpisodeSelectionForEdit(profile,id),remoteEpisode=ep(remoteBundle,id);if(hiddenEpisode&&!same(hiddenEpisode,remoteEpisode))conflicts.push({id,title:title.title,kind:'episode',base:null,local:hiddenEpisode,remote:remoteEpisode})}
 }
 for(const title of merged.bundle.titles.titles){const id=title.id;if(removedIds.has(id)||!baseIds.has(id)||!localIds.has(id)||!remoteIds.has(id))continue;
  for(const kind of ['label','episode'] as const){if(kind==='episode'&&!/^tmdb-(?:tv|anime)-[1-9]\d{0,9}$/.test(id))continue;
   const b:Value=kind==='label'?label(base,id):ep(base,id),l:Value=kind==='label'?label(local,id):ep(local,id),r:Value=kind==='label'?label(remoteBundle,id):ep(remoteBundle,id);let result=l;
   if(same(l,b))result=r;else if(!same(r,b)&&!same(l,r))conflicts.push({id,title:title.title,kind,base:b,local:l,remote:r});
   if(kind==='label'){if(result===null)delete labels[id];else labels[id]=result as PlanStatus}else{if(result===null)delete episodes[id];else episodes[id]=result as EpisodeSelection}
   if(!same(l,result))changes.push({id,title:title.title,kind,before:l,after:result});
  }
 }
 // Keep insertion order aligned with export for the post-merge integrity check.
 const orderedLabels:typeof labels={},orderedEpisodes:typeof episodes={};for(const id of [...Object.keys(hiddenPlan),...Object.keys(labels)])if(labels[id]&&!orderedLabels[id])orderedLabels[id]=labels[id];for(const t of merged.bundle.titles.titles)if(episodes[t.id])orderedEpisodes[t.id]=episodes[t.id]
 const titles=merged.bundle.titles.titles.filter(t=>!removedIds.has(t.id)),collections=merged.bundle.collections.collections.map(c=>({...c,items:c.items.filter(id=>!removedIds.has(id))}));
 const bundle=parseBundle({...merged.bundle,titles:{...merged.bundle.titles,titles},collections:{...merged.bundle.collections,collections},labels:orderedLabels,episodes:orderedEpisodes});
 return {bundle,changes,conflicts,titleRemovals,titleConflicts,localSavedBefore,watchPlanBefore,localBefore:JSON.stringify(local),orphanBefore:merged.orphanBefore,remoteBundle,checkpoint:record,remote:{revision:remote.revision,epoch:remote.epoch,sequence:remote.sequence},addedTitles:merged.addedTitles,addedCollections:merged.addedCollections,addedReferences:merged.addedReferences};
}
export type ThreeWayPreview=Awaited<ReturnType<typeof previewThreeWay>>;
export type ConflictChoice={id:string;kind:'label'|'episode';choice:'local'|'remote'};
export type TitleConflictChoice={id:string;choice:'keep'|'remove'};
/** Apply reviewed conflict choices to the already captured preview. Default is local;
 * never accept a choice for a different or no-longer-present conflict. */
export function chooseThreeWay(preview:ThreeWayPreview,choices:ConflictChoice[],titleChoices:TitleConflictChoice[]=[]):ThreeWayPreview{
 if(!Array.isArray(choices)||choices.length>preview.conflicts.length)throw Error('Invalid conflict choices.');
 const conflicts=new Map(preview.conflicts.map(c=>[`${c.kind}:${c.id}`,c])),seen=new Set<string>();
 if(preview.bundle.version!==2)throw Error('Unsupported merge.');
 const labels={...preview.bundle.labels},episodes={...preview.bundle.episodes},changes=[...preview.changes];let titles=[...preview.bundle.titles.titles],collections=preview.bundle.collections.collections.map(c=>({...c,items:[...c.items]}));const titleRemovals=[...preview.titleRemovals],titleConflicts=new Map(preview.titleConflicts.map(c=>[c.id,c])),titleSeen=new Set<string>(),watchPlan=JSON.parse(preview.watchPlanBefore) as Record<string,PlanStatus>,localSaved=JSON.parse(preview.localSavedBefore) as {id:string}[];
 for(const choice of choices){const key=`${choice.kind}:${choice.id}`,c=conflicts.get(key);if(!c||seen.has(key)||(choice.choice!=='local'&&choice.choice!=='remote'))throw Error('A conflict choice is invalid or stale. Compare again.');seen.add(key);if(choice.choice==='local')continue;
  if(c.kind==='label'){if(c.remote===null)delete labels[c.id];else labels[c.id]=c.remote as PlanStatus}else{if(c.remote===null)delete episodes[c.id];else episodes[c.id]=c.remote as EpisodeSelection}
  if(!same(c.local,c.remote))changes.push({id:c.id,title:c.title,kind:c.kind,before:c.local,after:c.remote});
 }
 if(!Array.isArray(titleChoices)||titleChoices.length!==preview.titleConflicts.length)throw Error('Review every saved-title deletion conflict before continuing.');
 for(const choice of titleChoices){const conflict=titleConflicts.get(choice.id);if(!conflict||titleSeen.has(choice.id)||(choice.choice!=='keep'&&choice.choice!=='remove'))throw Error('A title conflict choice is invalid or stale. Compare again.');titleSeen.add(choice.id);
  if(choice.choice==='remove'){if(conflict.deletedBy==='remote'&&localSaved.filter(x=>x.id===choice.id).length!==1)throw Error('This device has duplicate saved title IDs. No changes were made.');titles=titles.filter(t=>t.id!==choice.id);collections=collections.map(c=>({...c,items:c.items.filter(id=>id!==choice.id)}));delete labels[choice.id];delete episodes[choice.id];titleRemovals.push(conflict)}

 }
 // Existing plan order is used by local export, including labels hidden while unsaved.
 const orderedLabels:typeof labels={};for(const id of [...Object.keys(watchPlan),...Object.keys(labels)])if(labels[id]&&!orderedLabels[id])orderedLabels[id]=labels[id];
 // Export orders selections by saved-title order; keep that order for the integrity check.
 const orderedEpisodes:typeof episodes={};for(const t of titles)if(episodes[t.id])orderedEpisodes[t.id]=episodes[t.id];
 return {...preview,bundle:parseBundle({...preview.bundle,titles:{...preview.bundle.titles,titles},collections:{...preview.bundle.collections,collections},labels:orderedLabels,episodes:orderedEpisodes}),changes:changes.filter(c=>titles.some(t=>t.id===c.id)),titleRemovals,titleConflicts:[]};
}
export async function applyThreeWay(profile:string,c:SyncCredentials,preview:ThreeWayPreview,signal?:AbortSignal){
 if(preview.titleConflicts.length)throw Error('Resolve saved-title deletion conflicts on both devices before merging. No changes were made.');
 const current=makeBundleWithEpisodes(profile).bundle;if(JSON.stringify(readSavedListForEdit(profile))!==preview.localSavedBefore||JSON.stringify(readWatchPlan(profile))!==preview.watchPlanBefore||JSON.stringify(current)!==preview.localBefore||JSON.stringify(orphanSelections(profile,current,preview.remoteBundle))!==preview.orphanBefore)throw Error('This device changed after comparison. Nothing was changed; compare again.');
 const checkpoint=await loadCheckpoint(profile,c);if(JSON.stringify(checkpoint.record)!==JSON.stringify(preview.checkpoint))throw Error('The checkpoint changed. Nothing was changed; compare again.');checkLineage(checkpoint.record,preview.remote);const latest=await checkRemote(c,signal);if(!latest||latest.revision!==preview.remote.revision||latest.epoch!==preview.remote.epoch||latest.sequence!==preview.remote.sequence)throw Error('The remote copy changed after comparison. Nothing was changed; compare again.');if(signal?.aborted)throw Error('Comparison cancelled. Nothing was changed.');const refreshed=makeBundleWithEpisodes(profile).bundle;if(JSON.stringify(readSavedListForEdit(profile))!==preview.localSavedBefore||JSON.stringify(readWatchPlan(profile))!==preview.watchPlanBefore||JSON.stringify(refreshed)!==preview.localBefore||JSON.stringify(orphanSelections(profile,refreshed,preview.remoteBundle))!==preview.orphanBefore||JSON.stringify(readCheckpoint(profile,c))!==JSON.stringify(preview.checkpoint))throw Error('This device changed after comparison. Nothing was changed; compare again.');
 try{applyThreeWayLocal(profile,preview)}catch(e){throw Error(`Local merge stopped; some local changes may already be applied. No upload was attempted. ${e instanceof Error?e.message:''}`)}
 const target=JSON.stringify(preview.bundle);let encrypted:string;
 try{if(JSON.stringify(makeBundleWithEpisodes(profile).bundle)!==target)throw Error('Local data changed during merge.');encrypted=await encryptBundle(preview.bundle,c.recoveryKey);if(JSON.stringify(makeBundleWithEpisodes(profile).bundle)!==target||JSON.stringify(readCheckpoint(profile,c))!==JSON.stringify(preview.checkpoint))throw Error('Local data or checkpoint changed during encryption.');}catch(e){throw Error(`Local changes may have applied; no upload was attempted. ${e instanceof Error?e.message:''}`)}
 try{return {...await uploadEncryptedWithReceipt(c,encrypted,preview.remote.revision,signal),encrypted}}catch(e){throw Error(`Local changes were applied, but remote upload was not confirmed. Check both copies before retrying. ${e instanceof Error?e.message:''}`)}
}
/** Apply only the reviewed local library stages. Unified sync can keep collections
 * untouched here and apply their identity-aware result in its own guarded stage. */
export function applyThreeWayLocal(profile:string,preview:ThreeWayPreview,preserveCollections=false){
 const ids=new Set(preview.bundle.titles.titles.map(t=>t.id)),currentCollections=makeBundleWithEpisodes(profile).bundle.collections;const toImport=preserveCollections?parseBundle({...preview.bundle,collections:{...currentCollections,collections:currentCollections.collections.map(c=>({...c,items:c.items.filter(id=>ids.has(id))}))}}):preview.bundle;
 importBundle(profile,toImport);const remoteRemovals=preview.titleRemovals.filter(x=>x.deletedBy==='remote').map(x=>x.id);if(remoteRemovals.length)removeSavedItems(profile,remoteRemovals);for(const change of preview.changes){if(change.kind==='label'){const value=readWatchPlan(profile)[change.id]||null;if(!same(value,change.before)&&!same(value,change.after))throw Error('A label changed during merge.');if(!same(value,change.after)){const r=setWatchPlan(profile,[change.id],(change.after||'clear') as PlanStatus|'clear');if(r.skipped)throw Error('A title is no longer saved.')}}else{const value=readEpisodeSelectionForEdit(profile,change.id);if(!same(value,change.before)&&!same(value,change.after))throw Error('An episode selection changed during merge.');if(!same(value,change.after)){if(change.after===null)clearEpisodeSelection(profile,change.id);else saveEpisodeSelection(profile,change.id,change.after as EpisodeSelection)}}}
}
