"use client";
import {useCallback,useEffect,useState} from 'react';
import type {DiscoverItem} from '@/app/api/discover/route';
import {useHub} from '@/lib/store';
import {MY_LIST_CHANGED_EVENT,readSavedListForEdit,removeSavedItems,restoreSavedItems} from '@/lib/myList';
/** Unlike the legacy save control, never overwrite unreadable My List storage. */
export function SafeTitleSave({item}:{item:DiscoverItem}){
 const {activeProfile}=useHub(),[saved,setSaved]=useState(false),[error,setError]=useState(''),[ready,setReady]=useState(false);
 const sync=useCallback(()=>{try{setSaved(readSavedListForEdit(activeProfile.id).some(x=>x.id===item.id));setError('')}catch(e){setError(e instanceof Error?e.message:'My List is unavailable.')}finally{setReady(true)}},[activeProfile.id,item.id]);
 useEffect(()=>{sync();window.addEventListener(MY_LIST_CHANGED_EVENT,sync);window.addEventListener('storage',sync);window.addEventListener('focus',sync);return()=>{window.removeEventListener(MY_LIST_CHANGED_EVENT,sync);window.removeEventListener('storage',sync);window.removeEventListener('focus',sync)}},[sync]);
 function toggle(){try{const exists=readSavedListForEdit(activeProfile.id).some(x=>x.id===item.id);if(exists)removeSavedItems(activeProfile.id,[item.id]);else restoreSavedItems(activeProfile.id,[{item,index:0}]);sync()}catch(e){setError(e instanceof Error?e.message:'My List could not be updated.')}}
 return <><button type="button" disabled={!ready||!!error} onClick={toggle} aria-pressed={saved} aria-label={saved?`Remove ${item.title} from My List`:`Add ${item.title} to My List`} className={`min-h-10 rounded-md border px-4 py-1.5 text-xs font-semibold disabled:opacity-50 ${saved?'border-white bg-white text-black':'border-white/15 bg-white/5 text-white'}`}>{saved?'✓ In My List':'+ My List'}</button>{error&&<p role="alert" className="basis-full text-xs text-amber-300">{error}</p>}</>
}
