"use client";
import {makeBundle,parseBundle,encryptBundle,importBundle,type Bundle} from '@/lib/encryptedTransfer';
import {uploadEncrypted,type SyncCredentials} from '@/lib/syncLab';
import type {PlanStatus} from '@/lib/watchPlan';

/** Non-destructive union: no deletion or rename propagation; same-name collections merge.
 * Existing local title metadata and conflicting manual labels win, and conflicts are reported. */
export function reconcileBundles(localInput:Bundle,remoteInput:Bundle){
 const local=parseBundle(localInput),remote=parseBundle(remoteInput);if(local.version!==1||remote.version!==1)throw Error('This lab cannot safely reconcile the newer transfer format. No changes were made.');const titles=[...local.titles.titles];const titleIds=new Set(titles.map(t=>t.id));let addedTitles=0;
 for(const item of remote.titles.titles)if(!titleIds.has(item.id)){titles.push(item);titleIds.add(item.id);addedTitles++}
 if(titles.length>1000)throw Error('The combined snapshot exceeds 1,000 supported titles. No changes were made.');
 const collections=local.collections.collections.map(c=>({name:c.name,items:[...c.items]}));let addedCollections=0,addedReferences=0;
 for(const incoming of remote.collections.collections){let target=collections.find(c=>c.name.toLocaleLowerCase()===incoming.name.toLocaleLowerCase());if(!target){if(collections.length>=20)throw Error('The combined snapshot exceeds 20 collections. No changes were made.');target={name:incoming.name,items:[]};collections.push(target);addedCollections++}const ids=new Set(target.items);for(const id of incoming.items)if(!ids.has(id)){if(target.items.length>=500)throw Error(`A combined collection exceeds 500 titles. No changes were made.`);target.items.push(id);ids.add(id);addedReferences++}}
 const labels:{[id:string]:PlanStatus}={...local.labels},conflicts:{id:string;title:string;local:PlanStatus;remote:PlanStatus}[]=[];let addedLabels=0;
 for(const [id,value] of Object.entries(remote.labels)){if(labels[id]&&labels[id]!==value){conflicts.push({id,title:titles.find(t=>t.id===id)?.title||id,local:labels[id],remote:value});continue}if(!labels[id]){labels[id]=value;addedLabels++}}
 const bundle=parseBundle({format:'hub-portable-library',version:1,titles:{format:'hub-saved-titles',version:1,titles},collections:{format:'hub-collections',version:1,collections},labels});
 return {bundle,addedTitles,addedCollections,addedReferences,addedLabels,conflicts};
}
export function previewReconcile(profile:string,remote:Bundle){const snapshot=makeBundle(profile),merged=reconcileBundles(snapshot.bundle,remote);return {...merged,localBefore:JSON.stringify(snapshot.bundle),skippedTitles:snapshot.skippedTitles,skippedReferences:snapshot.skippedReferences,skippedLabels:snapshot.skippedLabels}}
export type ReconcilePreview=ReturnType<typeof previewReconcile>;
/** Apply the preview locally in existing non-atomic merge stages, then encrypt and CAS upload.
 * A failure can leave local changes applied, and a network failure can leave remote outcome unknown. */
export async function applyReconcile(c:SyncCredentials,profile:string,revision:string,preview:ReconcilePreview,signal?:AbortSignal){
 if(JSON.stringify(makeBundle(profile).bundle)!==preview.localBefore)throw Error('This device’s supported library changed. Compare again; nothing was changed by this action.');
 try{importBundle(profile,preview.bundle)}catch(e){throw Error(`Local merge stopped; some local stages may already be applied. No upload was attempted. ${e instanceof Error?e.message:''}`)}
 const target=JSON.stringify(preview.bundle);if(JSON.stringify(makeBundle(profile).bundle)!==target)throw Error('The local library changed during merge. Some local changes may have applied; no upload was attempted. Compare again.');
 let encrypted:string;try{encrypted=await encryptBundle(preview.bundle,c.recoveryKey)}catch(e){throw Error(`Local merge applied, but encryption failed; no upload was attempted. ${e instanceof Error?e.message:''}`)}
 if(JSON.stringify(makeBundle(profile).bundle)!==target)throw Error('The local library changed during encryption. Local merge was applied; no upload was attempted. Compare again.');
 try{const result=await uploadEncrypted(c,encrypted,revision,signal);return result}catch(e){throw Error(`Local merge was applied, but remote upload was not confirmed. Check the lab copy before retrying. ${e instanceof Error?e.message:''}`)}
}
