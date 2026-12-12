"use client";
import {useEffect,useState} from 'react';
/** The native app alone handles this path; it is not a web API. */
export function AndroidProtection(){
 const [app,setApp]=useState(false);
 useEffect(()=>setApp(/\bHubAndroid\/2\b/.test(navigator.userAgent)),[]);
 if(!app)return null;
 return <section className="mt-6 rounded-2xl border border-white/10 bg-zinc-900 p-5"><h2 className="text-lg font-bold">Content blocking</h2><p className="mt-1 text-sm text-zinc-400">Manage blocking for this app. Some players may need it turned off.</p><a href="/android/settings" className="mt-3 inline-block rounded bg-white px-4 py-2 text-sm font-bold text-black">Manage</a><a href="/android/licenses" className="ml-4 inline-block text-sm underline">Open source notices</a></section>;
}
