"use client";
/** Local storage adapter for identity-aware collection sync. Not yet network-wired.
 * It touches only the collection key; unsupported and unsaved references stay local. */
import {getCustomLists,CUSTOM_LISTS_EVENT,type CustomList} from '@/lib/customLists';
import {readSavedListForEdit} from '@/lib/myList';
import {validateSyncCollections,type SyncCollection} from '@/lib/syncCollectionModel';
const portable=/^tmdb-(?:movie|tv|anime)-[1-9]\d{0,9}$/;
const key=(profile:string)=>`hub_custom_lists_v1_${profile}`;
export type CollectionStorageGuard={lists:string;saved:string};
export type IdentityAdoption={localId:string;sharedId:string};
export function readCollectionSyncSnapshot(profile:string){
 const lists=getCustomLists(profile),saved=readSavedListForEdit(profile),savedIds=new Set(saved.map(x=>x.id));
 const projection=lists.map(list=>({id:list.id,name:list.name,items:list.items.filter(id=>portable.test(id)&&savedIds.has(id))}));
 const collections=validateSyncCollections(projection),skippedReferences=lists.reduce((n,l)=>n+l.items.filter(id=>!portable.test(id)||!savedIds.has(id)).length,0);
 return {collections,skippedReferences,guard:{lists:JSON.stringify(lists),saved:JSON.stringify(saved)}};
}
/** One collection-key write after a guarded preview. Identity adoption is explicit.
 * Existing nonportable/unsaved references and ordering are preserved. A deletion that
 * would discard any such reference is refused, as are missing saved titles and limits.
 * This is not an atomic transaction with other storage keys or other browser tabs. */
function prepareCollectionSyncSnapshot(profile:string,input:SyncCollection[],guard:CollectionStorageGuard,adoptions:IdentityAdoption[],prospectiveSavedIds?:Set<string>){
 const desired=validateSyncCollections(input),lists=getCustomLists(profile),saved=readSavedListForEdit(profile);
 if(!guard||JSON.stringify(lists)!==guard.lists||JSON.stringify(saved)!==guard.saved)throw Error('Collections or My List changed since review. No changes were made.');
 if(!Array.isArray(adoptions)||adoptions.length>20)throw Error('Invalid collection identity choices.');
 const oldIds=new Set(lists.map(x=>x.id)),targets=new Set(desired.map(x=>x.id)),sourceSeen=new Set<string>(),targetSeen=new Set<string>();
 for(const x of adoptions){if(!x||typeof x.localId!=='string'||typeof x.sharedId!=='string'||!oldIds.has(x.localId)||!targets.has(x.sharedId)||sourceSeen.has(x.localId)||targetSeen.has(x.sharedId)||x.localId===x.sharedId)throw Error('Invalid collection identity choices.');sourceSeen.add(x.localId);targetSeen.add(x.sharedId)}
 const map=new Map(adoptions.map(x=>[x.localId,x.sharedId])),mapped=lists.map(l=>({...l,id:map.get(l.id)||l.id}));if(new Set(mapped.map(x=>x.id)).size!==mapped.length)throw Error('Collection identities collide. No changes were made.');
 const savedIds=prospectiveSavedIds||new Set(saved.map(x=>x.id));if(desired.some(c=>c.items.some(id=>!savedIds.has(id))))throw Error('Some collection titles are not saved on this device. Sync saved titles first.');
 const desiredMap=new Map(desired.map(x=>[x.id,x])),result:CustomList[]=[];
 for(const old of mapped){const next=desiredMap.get(old.id),protectedIds=old.items.filter(id=>!portable.test(id)||!savedIds.has(id));if(!next){if(protectedIds.length)throw Error('A deleted collection contains unsupported or unsaved references. No changes were made.');continue}
  const wanted=new Set(next.items),kept=old.items.filter(id=>!portable.test(id)||!savedIds.has(id)||wanted.has(id)),existing=new Set(kept),added=next.items.filter(id=>!existing.has(id)),items=[...kept,...added];if(items.length>500)throw Error('A collection would exceed 500 references. No changes were made.');result.push({...old,name:next.name,items});desiredMap.delete(old.id);
 }
 for(const next of desiredMap.values())result.push({id:next.id,name:next.name,items:[...next.items]});if(result.length>20)throw Error('Too many collections. No changes were made.');
 // Verify represented output before the single write; validators reject duplicates/names.
 validateSyncCollections(result.map(l=>({id:l.id,name:l.name,items:l.items.filter(id=>portable.test(id)&&savedIds.has(id))})));
 return {result,lists,collections:desired.length,adopted:adoptions.length,retainedLocalReferences:result.reduce((n,l)=>n+l.items.filter(id=>!portable.test(id)||!savedIds.has(id)).length,0)};
}
/** Read-only preflight for a unified sync whose saved-title stage has not yet run. */
export function previewCollectionSyncSnapshot(profile:string,input:SyncCollection[],guard:CollectionStorageGuard,adoptions:IdentityAdoption[],prospectiveSavedIds:Set<string>){
 // A title imported in an earlier stage can make an old hidden reference visible again.
 // It was excluded from the checkpoint, so never interpret its absence as a deletion.
 const lists=getCustomLists(profile),saved=readSavedListForEdit(profile),oldSaved=new Set(saved.map(x=>x.id)),mapping=new Map(adoptions.map(x=>[x.localId,x.sharedId])),desired=new Map(validateSyncCollections(input).map(x=>[x.id,x]));
 for(const list of lists){const next=desired.get(mapping.get(list.id)||list.id);for(const id of list.items)if(portable.test(id)&&!oldSaved.has(id)&&prospectiveSavedIds.has(id)&&!next?.items.includes(id))throw Error('A previously unsaved collection reference would become active. Save that title first and compare again.');}
 const {result,collections,adopted,retainedLocalReferences}=prepareCollectionSyncSnapshot(profile,input,guard,adoptions,prospectiveSavedIds);return {result,collections,adopted,retainedLocalReferences};
}
export function applyCollectionSyncSnapshot(profile:string,input:SyncCollection[],guard:CollectionStorageGuard,adoptions:IdentityAdoption[]=[]){
 const {result,lists,collections,adopted,retainedLocalReferences}=prepareCollectionSyncSnapshot(profile,input,guard,adoptions);if(JSON.stringify(result)!==JSON.stringify(lists)){localStorage.setItem(key(profile),JSON.stringify(result));window.dispatchEvent(new Event(CUSTOM_LISTS_EVENT))}return {collections,adopted,retainedLocalReferences};
}
