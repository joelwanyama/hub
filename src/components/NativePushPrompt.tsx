"use client";
import {useEffect,useState} from 'react';
import {useHub} from '@/lib/store';
import {nativeAvailable,nativeActive,nativeConfigured,enableNativePush} from '@/lib/nativePushClient';

/** Ask once; registration and Android's permission prompt follow only an explicit choice. */
export function NativePushPrompt(){
 const {activeProfile,hydrated,needsSetup}=useHub();
 const [visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{let alive=true;if(!hydrated||needsSetup||activeProfile.isKids||!nativeAvailable())return;
  try{if(nativeActive()||localStorage.getItem('hub_native_alert_prompt_v1'))return}catch{return}
  nativeConfigured().then(ok=>{if(alive&&ok)setVisible(true)}).catch(()=>{});return()=>{alive=false};
 },[hydrated,needsSetup,activeProfile.id,activeProfile.isKids]);
 function later(){try{localStorage.setItem('hub_native_alert_prompt_v1','1')}catch{}setVisible(false)}
 async function enable(){setBusy(true);setError('');try{await enableNativePush(activeProfile.id);try{localStorage.setItem('hub_native_alert_prompt_v1','1')}catch{}setVisible(false)}catch(e){setError(e instanceof Error?e.message:'Could not turn on alerts.')}finally{setBusy(false)}}
 if(!visible)return null;
 return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 px-5"><section role="dialog" aria-modal="true" aria-labelledby="hub-alert-title" className="w-full max-w-sm rounded-2xl bg-zinc-900 p-6 text-white"><h2 id="hub-alert-title" className="text-xl font-bold">Turn on Hub alerts?</h2><p className="mt-2 text-sm text-zinc-300">Get alerts for followed matches and saved titles. Hub and Firebase receive your notification token and preferences.</p>{error&&<p role="alert" className="mt-3 text-sm text-amber-300">{error}</p>}<div className="mt-5 flex gap-3"><button disabled={busy} onClick={()=>void enable()} className="rounded bg-white px-4 py-2 font-bold text-black disabled:opacity-50">{busy?'Please wait…':'Turn on'}</button><button disabled={busy} onClick={later} className="rounded bg-white/10 px-4 py-2 font-bold">Not now</button></div></section></div>;
}
