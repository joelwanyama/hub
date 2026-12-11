"use client";
import Link from 'next/link';
import {useCallback,useEffect,useState} from 'react';
import {useHub} from '@/lib/store';
import {MY_LIST_CHANGED_EVENT,readSavedListForEdit} from '@/lib/myList';
import {CUSTOM_LISTS_EVENT,addToCustomList,getCustomLists,removeFromCustomList,type CustomList} from '@/lib/customLists';
import {WATCH_PLAN_EVENT,canPlan,readWatchPlan,setWatchPlan,type PlanStatus} from '@/lib/watchPlan';

type View={saved:boolean;lists:CustomList[];label:PlanStatus|'clear';savedError:string;listsError:string;planError:string};
const blank:View={saved:false,lists:[],label:'clear',savedError:'',listsError:'',planError:''};
/** Profile-local organization only; no saved item or collection is implicitly created. */
export function TitleLibraryTools({id}:{id:string}){
 const {activeProfile}=useHub(),profile=activeProfile.id;
 const [view,setView]=useState<View>(blank),[message,setMessage]=useState(''),[ready,setReady]=useState(false);
 const refresh=useCallback(()=>{
  const next:View={...blank};
  try{next.saved=readSavedListForEdit(profile).some(x=>x.id===id)}catch{next.savedError='My List could not be read. No changes can be made here.'}
  try{next.lists=getCustomLists(profile)}catch{next.listsError='Collections could not be read. No collection changes were made.'}
  if(canPlan(id))try{next.label=readWatchPlan(profile)[id]||'clear'}catch{next.planError='Watch labels could not be read. No label changes were made.'}
  setView(next);setReady(true);
 },[profile,id]);
 useEffect(()=>{setMessage('');refresh();const onStorage=()=>refresh();for(const event of [MY_LIST_CHANGED_EVENT,CUSTOM_LISTS_EVENT,WATCH_PLAN_EVENT,'storage','focus'])window.addEventListener(event,onStorage);return()=>{for(const event of [MY_LIST_CHANGED_EVENT,CUSTOM_LISTS_EVENT,WATCH_PLAN_EVENT,'storage','focus'])window.removeEventListener(event,onStorage)}},[refresh]);
 function changeLabel(value:string){try{if(!['want','watching','finished','clear'].includes(value))throw Error('Invalid label.');const result=setWatchPlan(profile,[id],value as PlanStatus|'clear');setMessage(result.skipped?'Save this title to My List first.':result.changed?'Watch label updated.':'Watch label unchanged.')}catch(e){setMessage(e instanceof Error?e.message:'Could not update the watch label.')}finally{refresh()}}
 function changeCollection(listId:string,adding:boolean){try{if(!readSavedListForEdit(profile).some(x=>x.id===id))throw Error('Save this title to My List first.');if(adding){const result=addToCustomList(profile,listId,[id]);setMessage(result.added?'Added to collection.':'Already in collection.')}else{const removed=removeFromCustomList(profile,listId,[id]);setMessage(removed?'Removed from collection.':'Already removed from collection.')}}catch(e){setMessage(e instanceof Error?e.message:'Could not update the collection.')}finally{refresh()}}
 if(!ready)return <section aria-label="Organize this title" className="mt-6 rounded-xl border border-white/10 bg-zinc-900 p-5"><p role="status" className="text-sm text-zinc-400">Loading your title organization…</p></section>;
 return <section aria-label="Organize this title" className="mt-6 rounded-xl border border-white/10 bg-zinc-900 p-5 text-sm"><h2 className="text-lg font-bold">Organize this title</h2><p className="mt-2 text-zinc-400">Private to this profile on this device. Save the title to My List before organizing it.</p>{view.savedError&&<p role="alert" className="mt-3 text-amber-300">{view.savedError}</p>}{!view.savedError&&!view.saved&&<p className="mt-3 text-zinc-400">Not currently saved. Existing labels and collection references can remain if a title is removed and saved again.</p>}
 {canPlan(id)?<div className="mt-4"><label htmlFor={`title-plan-${id}`} className="block font-semibold">Watch label</label><p className="mt-1 text-xs text-zinc-400">A manual label, not playback progress.</p>{view.planError?<p role="alert" className="mt-2 text-amber-300">{view.planError} <Link href="/settings" className="underline">Manage labels in Settings</Link></p>:<select id={`title-plan-${id}`} value={view.label} disabled={!view.saved||!!view.savedError} onChange={e=>changeLabel(e.target.value)} className="mt-2 max-w-full rounded border border-white/10 bg-zinc-800 px-3 py-2 disabled:opacity-50"><option value="clear">No label</option><option value="want">Want to watch</option><option value="watching">Watching</option><option value="finished">Finished</option></select>}</div>:<p className="mt-4 text-zinc-400">Watch labels are available for supported TMDB titles; AniList titles can still be saved and added to collections.</p>}
 <div className="mt-5"><h3 className="font-semibold">Collections</h3>{view.listsError?<p role="alert" className="mt-2 text-amber-300">{view.listsError}</p>:view.lists.length===0?<p className="mt-2 text-zinc-400">No collections yet.</p>:<ul className="mt-2 space-y-2">{view.lists.map(list=>{const member=list.items.includes(id);return <li key={list.id} className="flex flex-wrap items-center justify-between gap-2 rounded bg-zinc-800 p-3"><span className="break-all">{list.name} <span className="text-xs text-zinc-400">({list.items.length}/500)</span></span><button type="button" disabled={!view.saved||!!view.savedError} onClick={()=>changeCollection(list.id,!member)} aria-label={`${member?'Remove from':'Add to'} collection ${list.name}`} className="rounded bg-white/10 px-3 py-2 text-xs font-semibold disabled:opacity-50">{member?'Remove':'Add'}</button></li>})}</ul>}<Link href="/my-collections" className="mt-3 inline-block text-zinc-300 underline">Manage collections</Link></div>{message&&<p role="status" className="mt-3 text-zinc-200">{message}</p>}</section>
}
