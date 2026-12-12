"use client";
import {useEffect,useState} from 'react';
import {useHub} from '@/lib/store';
import {disableNativePush,enableNativePush,nativeActive,nativeConfigured,testNativePush} from '@/lib/nativePushClient';
export function NativePushSettings(){
 const {activeProfile}=useHub();const [active,setActive]=useState(false),[configured,setConfigured]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{let live=true;try{setActive(nativeActive())}catch{}nativeConfigured().then(v=>{if(live){setConfigured(v);if(!v)setMessage('Android alerts are not ready yet.')}}).catch(()=>{if(live)setMessage('Notifications are unavailable.')});return()=>{live=false}},[]);
 async function toggle(){if(busy)return;setBusy(true);setMessage('');try{if(active){await disableNativePush();setActive(false)}else{await enableNativePush(activeProfile.id);setActive(true)}}catch(e){setMessage(e instanceof Error?e.message:'Could not change alerts.')}finally{setBusy(false)}}
 async function test(){setBusy(true);try{await testNativePush();setMessage('Test scheduled. Close Hub and check notifications in a few minutes.')}catch(e){setMessage(e instanceof Error?e.message:'Could not send the test alert.')}finally{setBusy(false)}}
 return <section className="mt-6 rounded-2xl border border-white/10 bg-zinc-900 p-5"><div className="flex items-center justify-between gap-4"><div><h2 className="text-lg font-bold">Alerts when Hub is closed</h2><p className="mt-1 text-sm text-zinc-400">Enabling alerts shares this device’s notification token, followed matches and up to 12 saved titles with Hub and Firebase. You can turn alerts off here. Delivery may vary.</p></div><button role="switch" aria-label="Closed-app alerts" aria-checked={active} disabled={busy||(!configured&&!active)} onClick={toggle} className={`shrink-0 rounded-full px-4 py-2 font-bold ${active?'bg-white text-black':'bg-zinc-700 text-white'} disabled:opacity-50`}>{active?'On':'Off'}</button></div>{active&&<button onClick={test} disabled={busy} className="mt-3 text-sm underline">Send an alert</button>}{message&&<p role="status" className="mt-2 text-sm text-zinc-300">{message}</p>}</section>
}
