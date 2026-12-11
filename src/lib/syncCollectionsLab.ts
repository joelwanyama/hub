"use client";
/** Separate, local-only collection-vault experiment. Not a production sync protocol. */
import {encryptLabContent,decryptLabContent} from '@/lib/encryptedTransfer';
import {deriveSyncCredentials,checkRemote,uploadEncryptedWithReceipt,deleteRemote,type SyncCredentials,type Receipt} from '@/lib/syncLab';
import {authenticateCheckpoint,readCheckpoint,saveCheckpoint,clearCheckpoint} from '@/lib/syncCheckpoint';
import {readCollectionSyncSnapshot,applyCollectionSyncSnapshot,type IdentityAdoption} from '@/lib/syncCollectionStorage';
import {compareCollections,validateSyncCollections,type CollectionDecision,type SyncCollection} from '@/lib/syncCollectionModel';
import {previewIdentityBootstrap,resolveIdentityBootstrap,type IdentityChoice} from '@/lib/syncIdentityBootstrap';
const checkpointProfile=(profile:string)=>`${profile}_collections`;
type Remote=Receipt&{encrypted:string};
type Content={format:'hub-collection-sync';version:1;collections:SyncCollection[]};
const cpKey=(profile:string)=>`hub_sync_checkpoint_v1_${checkpointProfile(profile)}`;
function parseContent(x:unknown):Content{if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Invalid collection sync content.');const v=x as Record<string,unknown>;if(v.format!=='hub-collection-sync'||v.version!==1||!Array.isArray(v.collections)||Object.keys(v).sort().join(',')!=='collections,format,version')throw Error('Unsupported collection sync content.');return {format:'hub-collection-sync',version:1,collections:validateSyncCollections(v.collections as SyncCollection[])}}
const content=(collections:SyncCollection[]):Content=>({format:'hub-collection-sync',version:1,collections:validateSyncCollections(collections)});
function checkLineage(base:Receipt,remote:Receipt){if(base.epoch!==remote.epoch||remote.sequence<base.sequence||(remote.sequence===base.sequence&&base.revision!==remote.revision))throw Error('Collection vault was reset or its history is inconsistent. Do not use this checkpoint.');}
export async function collectionCredentials(c:SyncCredentials){const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(`hub-sync-collections-key-v1:${c.recoveryKey}`)));const k=btoa(String.fromCharCode(...hash)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');return {...await deriveSyncCredentials(k),previewInvitation:c.previewInvitation,previewCookieSession:c.previewCookieSession}}
export async function inspectCollectionRemote(c:SyncCredentials){return checkRemote(await collectionCredentials(c))}
async function decrypt(c:SyncCredentials,encrypted:string){return parseContent(await decryptLabContent(encrypted,c.recoveryKey))}
const sameGuard=(a:{lists:string;saved:string},b:{lists:string;saved:string})=>a.lists===b.lists&&a.saved===b.saved;
async function storeReceipt(profile:string,c:SyncCredentials,r:Receipt,encrypted:string,signal?:AbortSignal){try{await saveCheckpoint(checkpointProfile(profile),c,r,encrypted,()=>!signal?.aborted);return true}catch{return false}}
export async function createCollectionRemote(profile:string,c0:SyncCredentials,signal?:AbortSignal){
 const c=await collectionCredentials(c0);if(localStorage.getItem(cpKey(profile))!==null)throw Error('This device has an existing collection checkpoint but no vault was found. Do not recreate it automatically.');const local=readCollectionSyncSnapshot(profile),encrypted=await encryptLabContent(content(local.collections),c.recoveryKey);if(!sameGuard(local.guard,readCollectionSyncSnapshot(profile).guard)||localStorage.getItem(cpKey(profile))!==null)throw Error('Collections, My List or checkpoint changed. Nothing was uploaded.');
 const result=await uploadEncryptedWithReceipt(c,encrypted,null,signal);return {receipt:result,checkpointSaved:await storeReceipt(profile,c,result,encrypted,signal),skippedReferences:local.skippedReferences};
}
export async function previewCollectionSync(profile:string,c0:SyncCredentials,remote:Remote){
 const c=await collectionCredentials(c0),local=readCollectionSyncSnapshot(profile),other=await decrypt(c,remote.encrypted);if(!sameGuard(local.guard,readCollectionSyncSnapshot(profile).guard))throw Error('Collections or My List changed during comparison. Compare again.');
 const cpRaw=localStorage.getItem(cpKey(profile));if(cpRaw===null){const proposed=previewIdentityBootstrap(local.collections,other.collections);return {mode:'bootstrap' as const,c,local,remote,remoteCollections:other.collections,proposed,checkpoint:null}}
 const checkpoint=await authenticateCheckpoint(checkpointProfile(profile),c);checkLineage(checkpoint,remote);const base=await decrypt(c,checkpoint.encrypted);if(!sameGuard(local.guard,readCollectionSyncSnapshot(profile).guard)||localStorage.getItem(cpKey(profile))!==cpRaw)throw Error('Collections or checkpoint changed during comparison. Compare again.');
 const compared=compareCollections(base.collections,local.collections,other.collections);return {mode:'three-way' as const,c,local,remote,remoteCollections:other.collections,base,compared,checkpoint};
}
export type CollectionSyncPreview=Awaited<ReturnType<typeof previewCollectionSync>>;
export function resolveCollectionPreview(p:CollectionSyncPreview,identityChoices:IdentityChoice[],decisions:CollectionDecision[]){
 let desired:SyncCollection[],adoptions:IdentityAdoption[]=[];if(p.mode==='bootstrap'){if(decisions.length)throw Error('Invalid collection decisions.');const resolved=resolveIdentityBootstrap(p.proposed,identityChoices);desired=resolved.collections;adoptions=resolved.adoptions}else{if(identityChoices.length)throw Error('Invalid collection identity choices.');const resolved=compareCollections(p.base.collections,p.local.collections,p.remoteCollections,decisions);if(!resolved.snapshot)throw Error('Review every collection conflict before continuing.');desired=resolved.snapshot}return {desired,adoptions};
}
export async function applyCollectionSync(profile:string,p:CollectionSyncPreview,identityChoices:IdentityChoice[],decisions:CollectionDecision[],signal?:AbortSignal){
 const verified=await decrypt(p.c,p.remote.encrypted);if(JSON.stringify(verified.collections)!==JSON.stringify(p.remoteCollections))throw Error('The collection preview is inconsistent. Compare again.');const {desired,adoptions}=resolveCollectionPreview(p,identityChoices,decisions);
 if(!sameGuard(p.local.guard,readCollectionSyncSnapshot(profile).guard))throw Error('Collections or My List changed since review. No changes were made.');
 if(p.mode==='bootstrap'){if(localStorage.getItem(cpKey(profile))!==null)throw Error('Collection checkpoint changed. No changes were made.')}else{const cp=await authenticateCheckpoint(checkpointProfile(profile),p.c);if(JSON.stringify(cp)!==JSON.stringify(p.checkpoint))throw Error('Collection checkpoint changed. No changes were made.');checkLineage(cp,p.remote)}
 const latest=await checkRemote(p.c,signal);if(!latest||latest.revision!==p.remote.revision||latest.epoch!==p.remote.epoch||latest.sequence!==p.remote.sequence)throw Error('Collection vault changed. No changes were made; compare again.');if(signal?.aborted)throw Error('Cancelled. No changes were made.');if(!sameGuard(p.local.guard,readCollectionSyncSnapshot(profile).guard))throw Error('Collections or My List changed since review. No changes were made.');if(p.mode==='bootstrap'?localStorage.getItem(cpKey(profile))!==null:JSON.stringify(readCheckpoint(checkpointProfile(profile),p.c))!==JSON.stringify(p.checkpoint))throw Error('Collection checkpoint changed. No changes were made.');
 try{applyCollectionSyncSnapshot(profile,desired,p.local.guard,adoptions)}catch(e){throw Error(`Collection update stopped. No upload was attempted. ${e instanceof Error?e.message:''}`)}
 let encrypted:string;try{const after=readCollectionSyncSnapshot(profile);if(JSON.stringify(after.collections)!==JSON.stringify(desired))throw Error('Local collection data differs from the reviewed result.');encrypted=await encryptLabContent(content(desired),p.c.recoveryKey);if(!sameGuard(after.guard,readCollectionSyncSnapshot(profile).guard))throw Error('Local collections changed during encryption.');if(p.mode==='bootstrap'?localStorage.getItem(cpKey(profile))!==null:JSON.stringify(readCheckpoint(checkpointProfile(profile),p.c))!==JSON.stringify(p.checkpoint))throw Error('Checkpoint changed during encryption.')}catch(e){throw Error(`Local collections may have changed; no upload was attempted. ${e instanceof Error?e.message:''}`)}
 try{const result=await uploadEncryptedWithReceipt(p.c,encrypted,p.remote.revision,signal);return {receipt:result,checkpointSaved:await storeReceipt(profile,p.c,result,encrypted,signal)}}catch(e){throw Error(`Local collections were updated, but remote upload was not confirmed. Check both copies. ${e instanceof Error?e.message:''}`)}
}

export function forgetCollectionCheckpoint(profile:string){clearCheckpoint(checkpointProfile(profile))}
export async function deleteCollectionRemote(profile:string,c0:SyncCredentials,remote:Remote,signal?:AbortSignal){const c=await collectionCredentials(c0);await deleteRemote(c,remote.revision,signal);try{forgetCollectionCheckpoint(profile);return {checkpointCleared:true}}catch{return {checkpointCleared:false}}}
