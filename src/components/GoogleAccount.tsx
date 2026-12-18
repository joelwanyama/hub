"use client";
import {useEffect,useState} from 'react';
export function GoogleAccount(){
 const [identity,setIdentity]=useState<{name:string;email:string}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[supported,setSupported]=useState(false);
 useEffect(()=>{let active=true;const host=location.hostname,managed=host==='hub-cloudflare.hub-2d4.workers.dev'||host==='localhost'||host==='127.0.0.1',oldWebView=/;\s*wv\)/i.test(navigator.userAgent)&&!/\bHubAndroid\/2\b/.test(navigator.userAgent);if(!managed||oldWebView)return;setSupported(true);fetch('/api/google/session',{cache:'no-store'}).then(r=>r.json()).then(x=>{if(active&&x.connected)setIdentity({name:x.name,email:x.email})}).catch(()=>{});return()=>{active=false}},[]);
 if(!supported)return null;
 async function signOut(){setBusy(true);try{const r=await fetch('/api/google/session',{method:'DELETE'});if(!r.ok)throw Error();location.assign('/')}catch{setError('Could not sign out.')}finally{setBusy(false)}}
 return <section className="mt-6 rounded-2xl border border-white/10 bg-zinc-900 p-5"><h2 className="text-lg font-bold">Google account</h2><p className="mt-1 text-sm text-zinc-400">Sign-in is optional. Profiles, saved items and history stay on this device and are not automatically synced.</p>{identity?<><p className="mt-1 text-sm text-zinc-400">{identity.name||identity.email}</p><button onClick={signOut} disabled={busy} className="mt-3 rounded bg-zinc-700 px-4 py-2 text-sm font-bold">Sign out</button></>:<a href="/api/google/auth" className="mt-3 inline-block rounded bg-white px-4 py-2 text-sm font-bold text-black">Sign in with Google</a>}{error&&<p role="status" className="mt-2 text-sm text-amber-300">{error}</p>}</section>
}
