"use client";
import {makeBundleWithEpisodes,parseBundle,encryptBundle,importBundle,type Bundle} from '@/lib/encryptedTransfer';
import {checkRemote,uploadEncryptedWithReceipt,type SyncCredentials} from '@/lib/syncLab';
import {readWatchPlan,type PlanStatus} from '@/lib/watchPlan';
import {readEpisodeSelectionForEdit,type EpisodeSelection} from '@/lib/episodeSelection';

/** Non-destructive union: no deletion or rename propagation; same-name collections merge.
 * Existing local title metadata and conflicting manual labels win, and conflicts are reported. */
export function reconcileBundles(localInput:Bundle,remoteInput:Bundle){
 const local=parseBundle(localInput),remote=parseBundle(remoteInput);const titles=[...local.titles.titles];const titleIds=new Set(titles.map(t=>t.id));let addedTitles=0;
 for(const item of remote.titles.titles)if(!titleIds.has(item.id)){titles.push(item);titleIds.add(item.id);addedTitles++}
 if(titles.length>1000)throw Error('The combined snapshot exceeds 1,000 supported titles. No changes were made.');
 const collections=local.collections.collections.map(c=>({name:c.name,items:[...c.items]}));let addedCollections=0,addedReferences=0;
 for(const incoming of remote.collections.collections){let target=collections.find(c=>c.name.toLocaleLowerCase()===incoming.name.toLocaleLowerCase());if(!target){if(collections.length>=20)throw Error('The combined snapshot exceeds 20 collections. No changes were made.');target={name:incoming.name,items:[]};collections.push(target);addedCollections++}const ids=new Set(target.items);for(const id of incoming.items)if(!ids.has(id)){if(target.items.length>=500)throw Error(`A combined collection exceeds 500 titles. No changes were made.`);target.items.push(id);ids.add(id);addedReferences++}}
 const labels:{[id:string]:PlanStatus}={...local.labels},conflicts:{id:string;title:string;local:PlanStatus;remote:PlanStatus}[]=[];let addedLabels=0;
 for(const [id,value] of Object.entries(remote.labels)){if(labels[id]&&labels[id]!==value){conflicts.push({id,title:titles.find(t=>t.id===id)?.title||id,local:labels[id],remote:value});continue}if(!labels[id]){labels[id]=value;addedLabels++}}
 const localEpisodes=local.version===2?local.episodes:{},remoteEpisodes=remote.version===2?remote.episodes:{},episodes:Record<string,EpisodeSelection>={},episodeConflicts:{id:string;title:string;local:EpisodeSelection;remote:EpisodeSelection}[]=[];let addedEpisodes=0;
 for(const t of titles){const a=localEpisodes[t.id],b=remoteEpisodes[t.id];if(a){episodes[t.id]=a;if(b&&(a.season!==b.season||a.episode!==b.episode))episodeConflicts.push({id:t.id,title:t.title,local:a,remote:b})}else if(b){episodes[t.id]=b;addedEpisodes++}}
 const bundle=parseBundle({format:'hub-portable-library',version:2,titles:{format:'hub-saved-titles',version:1,titles},collections:{format:'hub-collections',version:1,collections},labels,episodes});
 return {bundle,addedTitles,addedCollections,addedReferences,addedLabels,conflicts,addedEpisodes,episodeConflicts};
}
// A previously removed title can still have an unsaved local selection. Capture it too:
// importing the title must not replace that choice or produce a misleading preview.
export function orphanSelections(profile:string,local:Bundle,remote:Bundle){const saved=new Set(local.titles.titles.map(t=>t.id)),result:Record<string,EpisodeSelection|null>={};for(const title of remote.titles.titles)if(!saved.has(title.id)&&/^tmdb-(?:tv|anime)-[1-9]\d{0,9}$/.test(title.id))result[title.id]=readEpisodeSelectionForEdit(profile,title.id);return result}
export function previewReconcile(profile:string,remoteInput:Bundle){
 const remote=parseBundle(remoteInput),snapshot=makeBundleWithEpisodes(profile),orphans=orphanSelections(profile,snapshot.bundle,remote),watchPlan=readWatchPlan(profile),watchPlanBefore=JSON.stringify(watchPlan),merged=reconcileBundles(snapshot.bundle,remote);
 if(merged.bundle.version!==2)throw Error('Unsupported merge.');
 const remoteEpisodes=remote.version===2?remote.episodes:{},episodes={...merged.bundle.episodes};
 for(const [id,local] of Object.entries(orphans))if(local){const incoming=remoteEpisodes[id];if(incoming){merged.addedEpisodes--;if(local.season!==incoming.season||local.episode!==incoming.episode)merged.episodeConflicts.push({id,title:merged.bundle.titles.titles.find(t=>t.id===id)?.title||id,local,remote:incoming})}episodes[id]=local}
 // A local label can remain hidden after its title was removed. Preserve and report it
 // before importing that title; the regular export intentionally omits hidden labels.
 const localIds=new Set(snapshot.bundle.titles.titles.map(t=>t.id)),labels={...merged.bundle.labels};for(const title of remote.titles.titles){const id=title.id,hidden=watchPlan[id],incoming=remote.labels[id];if(localIds.has(id)||!hidden)continue;if(incoming){merged.addedLabels--;if(hidden!==incoming)merged.conflicts.push({id,title:title.title,local:hidden,remote:incoming})}labels[id]=hidden}
 const orderedLabels:Record<string,PlanStatus>={};for(const id of [...Object.keys(watchPlan),...Object.keys(labels)])if(labels[id]&&!orderedLabels[id])orderedLabels[id]=labels[id];
 const canonical:Record<string,EpisodeSelection>={};for(const t of merged.bundle.titles.titles)if(episodes[t.id])canonical[t.id]=episodes[t.id];
 const bundle=parseBundle({...merged.bundle,labels:orderedLabels,episodes:canonical});
 return {...merged,bundle,watchPlanBefore,localBefore:JSON.stringify(snapshot.bundle),orphanBefore:JSON.stringify(orphans),remoteForGuard:remote,skippedTitles:snapshot.skippedTitles,skippedReferences:snapshot.skippedReferences,skippedLabels:snapshot.skippedLabels};
}
export type ReconcilePreview=ReturnType<typeof previewReconcile>;
/** Apply the preview locally in existing non-atomic merge stages, then encrypt and CAS upload.
 * A failure can leave local changes applied, and a network failure can leave remote outcome unknown. */
export async function applyReconcile(c:SyncCredentials,profile:string,revision:string,preview:ReconcilePreview,signal?:AbortSignal){
 const unchanged=()=>JSON.stringify(readWatchPlan(profile))===preview.watchPlanBefore&&JSON.stringify(makeBundleWithEpisodes(profile).bundle)===preview.localBefore&&JSON.stringify(orphanSelections(profile,makeBundleWithEpisodes(profile).bundle,preview.remoteForGuard))===preview.orphanBefore;
 if(!unchanged())throw Error('This device’s supported library changed. Compare again; nothing was changed by this action.');
 const latest=await checkRemote(c,signal);if(!latest||latest.revision!==revision)throw Error('The remote copy changed after comparison. Nothing was changed; compare again.');if(signal?.aborted)throw Error('Comparison cancelled. Nothing was changed.');if(!unchanged())throw Error('This device’s supported library changed. Compare again; nothing was changed by this action.');
 try{importBundle(profile,preview.bundle)}catch(e){throw Error(`Local merge stopped; some local stages may already be applied. No upload was attempted. ${e instanceof Error?e.message:''}`)}
 const target=JSON.stringify(preview.bundle);if(JSON.stringify(makeBundleWithEpisodes(profile).bundle)!==target)throw Error('The local library changed during merge. Some local changes may have applied; no upload was attempted. Compare again.');
 let encrypted:string;try{encrypted=await encryptBundle(preview.bundle,c.recoveryKey)}catch(e){throw Error(`Local merge applied, but encryption failed; no upload was attempted. ${e instanceof Error?e.message:''}`)}
 if(JSON.stringify(makeBundleWithEpisodes(profile).bundle)!==target)throw Error('The local library changed during encryption. Local merge was applied; no upload was attempted. Compare again.');
 try{const result=await uploadEncryptedWithReceipt(c,encrypted,revision,signal);return {...result,encrypted}}catch(e){throw Error(`Local merge was applied, but remote upload was not confirmed. Check the lab copy before retrying. ${e instanceof Error?e.message:''}`)}
}
