"use client";
import {makeBundleWithEpisodes,parseBundle,importBundle,encryptBundle,type Bundle} from '@/lib/encryptedTransfer';
import {previewReconcile,orphanSelections} from '@/lib/syncReconcile';
import {readWatchPlan,setWatchPlan,type PlanStatus} from '@/lib/watchPlan';
import {readEpisodeSelectionForEdit,saveEpisodeSelection,clearEpisodeSelection,type EpisodeSelection} from '@/lib/episodeSelection';
import {loadCheckpoint,readCheckpoint,type Checkpoint} from '@/lib/syncCheckpoint';
import {checkRemote,uploadEncryptedWithReceipt,type SyncCredentials,type Receipt} from '@/lib/syncLab';

type Value=PlanStatus|EpisodeSelection|null;
type Change={id:string;title:string;kind:'label'|'episode';before:Value;after:Value};
type Conflict={id:string;title:string;kind:'label'|'episode';base:Value;local:Value;remote:Value};
const same=(a:Value,b:Value)=>JSON.stringify(a)===JSON.stringify(b);
const ep=(bundle:Bundle,id:string)=>bundle.version===2?bundle.episodes[id]||null:null;
const label=(bundle:Bundle,id:string)=>bundle.labels[id]||null;
function checkLineage(base:Checkpoint,remote:Receipt){if(base.epoch!==remote.epoch||remote.sequence<base.sequence||(remote.sequence===base.sequence&&remote.revision!==base.revision))throw Error('The lab copy was reset or its history is inconsistent. Do not use this checkpoint; compare without it.');}
/** A bounded three-way comparison of manual labels and episode choices only.
 * Saved-title/collection deletions and renames remain additive, deliberately. */
export async function previewThreeWay(profile:string,c:SyncCredentials,remote:Receipt&{encrypted:string}){
 const {record,bundle:base}=await loadCheckpoint(profile,c);checkLineage(record,remote);const remoteBundle=parseBundle(await (await import('@/lib/encryptedTransfer')).decryptBundle(remote.encrypted,c.recoveryKey));
 const local=makeBundleWithEpisodes(profile).bundle,merged=previewReconcile(profile,remoteBundle);if(merged.bundle.version!==2)throw Error('Unsupported merge.');
 const baseIds=new Set(base.titles.titles.map(x=>x.id)),localIds=new Set(local.titles.titles.map(x=>x.id)),remoteIds=new Set(remoteBundle.titles.titles.map(x=>x.id));
 const labels={...merged.bundle.labels},episodes={...merged.bundle.episodes},changes:Change[]=[],conflicts:Conflict[]=[];
 for(const title of merged.bundle.titles.titles){const id=title.id;if(!baseIds.has(id)||!localIds.has(id)||!remoteIds.has(id))continue;
  for(const kind of ['label','episode'] as const){if(kind==='episode'&&!/^tmdb-(?:tv|anime)-[1-9]\d{0,9}$/.test(id))continue;
   const b:Value=kind==='label'?label(base,id):ep(base,id),l:Value=kind==='label'?label(local,id):ep(local,id),r:Value=kind==='label'?label(remoteBundle,id):ep(remoteBundle,id);let result=l;
   if(same(l,b))result=r;else if(!same(r,b)&&!same(l,r))conflicts.push({id,title:title.title,kind,base:b,local:l,remote:r});
   if(kind==='label'){if(result===null)delete labels[id];else labels[id]=result as PlanStatus}else{if(result===null)delete episodes[id];else episodes[id]=result as EpisodeSelection}
   if(!same(l,result))changes.push({id,title:title.title,kind,before:l,after:result});
  }
 }
 // Keep insertion order aligned with export for the post-merge integrity check.
 const orderedLabels:typeof labels={},orderedEpisodes:typeof episodes={};for(const id of [...Object.keys(local.labels),...Object.keys(merged.bundle.labels)])if(labels[id]&&!orderedLabels[id])orderedLabels[id]=labels[id];for(const t of merged.bundle.titles.titles)if(episodes[t.id])orderedEpisodes[t.id]=episodes[t.id]
 const bundle=parseBundle({...merged.bundle,labels:orderedLabels,episodes:orderedEpisodes});
 return {bundle,changes,conflicts,localBefore:JSON.stringify(local),orphanBefore:merged.orphanBefore,remoteBundle,checkpoint:record,remote:{revision:remote.revision,epoch:remote.epoch,sequence:remote.sequence},addedTitles:merged.addedTitles,addedCollections:merged.addedCollections,addedReferences:merged.addedReferences};
}
export type ThreeWayPreview=Awaited<ReturnType<typeof previewThreeWay>>;
export type ConflictChoice={id:string;kind:'label'|'episode';choice:'local'|'remote'};
/** Apply reviewed conflict choices to the already captured preview. Default is local;
 * never accept a choice for a different or no-longer-present conflict. */
export function chooseThreeWay(preview:ThreeWayPreview,choices:ConflictChoice[]):ThreeWayPreview{
 if(!Array.isArray(choices)||choices.length>preview.conflicts.length)throw Error('Invalid conflict choices.');
 const conflicts=new Map(preview.conflicts.map(c=>[`${c.kind}:${c.id}`,c])),seen=new Set<string>();
 if(preview.bundle.version!==2)throw Error('Unsupported merge.');
 const labels={...preview.bundle.labels},episodes={...preview.bundle.episodes},changes=[...preview.changes];
 for(const choice of choices){const key=`${choice.kind}:${choice.id}`,c=conflicts.get(key);if(!c||seen.has(key)||(choice.choice!=='local'&&choice.choice!=='remote'))throw Error('A conflict choice is invalid or stale. Compare again.');seen.add(key);if(choice.choice==='local')continue;
  if(c.kind==='label'){if(c.remote===null)delete labels[c.id];else labels[c.id]=c.remote as PlanStatus}else{if(c.remote===null)delete episodes[c.id];else episodes[c.id]=c.remote as EpisodeSelection}
  if(!same(c.local,c.remote))changes.push({id:c.id,title:c.title,kind:c.kind,before:c.local,after:c.remote});
 }
 // Export orders selections by saved-title order; keep that order for the integrity check.
 const orderedEpisodes:typeof episodes={};for(const t of preview.bundle.titles.titles)if(episodes[t.id])orderedEpisodes[t.id]=episodes[t.id];
 return {...preview,bundle:parseBundle({...preview.bundle,labels,episodes:orderedEpisodes}),changes};
}
export async function applyThreeWay(profile:string,c:SyncCredentials,preview:ThreeWayPreview,signal?:AbortSignal){
 const current=makeBundleWithEpisodes(profile).bundle;if(JSON.stringify(current)!==preview.localBefore||JSON.stringify(orphanSelections(profile,current,preview.remoteBundle))!==preview.orphanBefore)throw Error('This device changed after comparison. Nothing was changed; compare again.');
 const checkpoint=await loadCheckpoint(profile,c);if(JSON.stringify(checkpoint.record)!==JSON.stringify(preview.checkpoint))throw Error('The checkpoint changed. Nothing was changed; compare again.');checkLineage(checkpoint.record,preview.remote);const latest=await checkRemote(c,signal);if(!latest||latest.revision!==preview.remote.revision||latest.epoch!==preview.remote.epoch||latest.sequence!==preview.remote.sequence)throw Error('The remote copy changed after comparison. Nothing was changed; compare again.');if(signal?.aborted)throw Error('Comparison cancelled. Nothing was changed.');const refreshed=makeBundleWithEpisodes(profile).bundle;if(JSON.stringify(refreshed)!==preview.localBefore||JSON.stringify(orphanSelections(profile,refreshed,preview.remoteBundle))!==preview.orphanBefore||JSON.stringify(readCheckpoint(profile,c))!==JSON.stringify(preview.checkpoint))throw Error('This device changed after comparison. Nothing was changed; compare again.');
 try{importBundle(profile,preview.bundle);for(const change of preview.changes){if(change.kind==='label'){const value=readWatchPlan(profile)[change.id]||null;if(!same(value,change.before)&&!same(value,change.after))throw Error('A label changed during merge.');if(!same(value,change.after)){const r=setWatchPlan(profile,[change.id],(change.after||'clear') as PlanStatus|'clear');if(r.skipped)throw Error('A title is no longer saved.')}}else{const value=readEpisodeSelectionForEdit(profile,change.id);if(!same(value,change.before)&&!same(value,change.after))throw Error('An episode selection changed during merge.');if(!same(value,change.after)){if(change.after===null)clearEpisodeSelection(profile,change.id);else saveEpisodeSelection(profile,change.id,change.after as EpisodeSelection)}}}}
 catch(e){throw Error(`Local merge stopped; some local changes may already be applied. No upload was attempted. ${e instanceof Error?e.message:''}`)}
 const target=JSON.stringify(preview.bundle);let encrypted:string;
 try{if(JSON.stringify(makeBundleWithEpisodes(profile).bundle)!==target)throw Error('Local data changed during merge.');encrypted=await encryptBundle(preview.bundle,c.recoveryKey);if(JSON.stringify(makeBundleWithEpisodes(profile).bundle)!==target||JSON.stringify(readCheckpoint(profile,c))!==JSON.stringify(preview.checkpoint))throw Error('Local data or checkpoint changed during encryption.');}catch(e){throw Error(`Local changes may have applied; no upload was attempted. ${e instanceof Error?e.message:''}`)}
 try{return {...await uploadEncryptedWithReceipt(c,encrypted,preview.remote.revision,signal),encrypted}}catch(e){throw Error(`Local changes were applied, but remote upload was not confirmed. Check both copies before retrying. ${e instanceof Error?e.message:''}`)}
}
