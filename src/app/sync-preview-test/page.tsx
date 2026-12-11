"use client";
// Dedicated test-only build entry; disabled unless explicitly built for isolated hosted testing.
import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {useHub} from '@/lib/store';
import {createRecoveryKey,deriveSyncCredentials,type SyncCredentials} from '@/lib/syncLab';
import UnifiedSyncLab from '@/components/UnifiedSyncLab';
const ENABLED=process.env.NEXT_PUBLIC_HUB_HOSTED_SYNC_TEST==='1';
export default function Page(){const {activeProfile,hydrated}=useHub();if(!ENABLED)return <main className="min-h-screen px-5 pt-28 text-white"><h1>Sync test unavailable</h1><Link href="/settings">Back to Settings</Link></main>;if(!hydrated)return <main className="px-5 pt-28 text-zinc-400">Loading profile…</main>;return <TestLab key={activeProfile.id} profile={activeProfile.id}/>}
function TestLab({profile}:{profile:string}){
 const [key,setKey]=useState(''),[invitation,setInvitation]=useState(''),[creds,setCreds]=useState<SyncCredentials|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);const version=useRef(0);
 useEffect(()=>()=>{version.current++},[]);
 function reset(){version.current++;setCreds(null);setError('');setBusy(false)}
 async function connect(){if(busy)return;const v=++version.current;setBusy(true);setError('');try{if(!/^[a-f0-9]{64}$/.test(invitation))throw Error('Enter the 64-character test invitation.');const c=await deriveSyncCredentials(key);if(v===version.current)setCreds({...c,previewInvitation:invitation})}catch(e){if(v===version.current)setError(e instanceof Error?e.message:'Invalid test credentials.')}finally{if(v===version.current)setBusy(false)}}
 return <main className="mx-auto min-h-screen max-w-3xl px-5 pb-20 pt-28 text-white"><h1 className="text-3xl font-bold">Isolated hosted sync test</h1><p className="mt-3 text-sm text-amber-200">Synthetic test data only. This is not a production account or a backup. Do not enter a recovery key or profile containing real data.</p><section className="mt-5 rounded-xl border border-amber-400/30 bg-zinc-900 p-4"><button type="button" disabled={busy} onClick={()=>{reset();setKey(createRecoveryKey())}} className="rounded bg-white/10 px-3 py-2">Generate test key</button><label className="mt-3 block text-sm">Sync recovery key<input type="password" autoComplete="off" spellCheck={false} disabled={busy} value={key} onChange={e=>{reset();setKey(e.target.value.trim())}} className="mt-1 block w-full rounded bg-zinc-800 px-3 py-2 font-mono"/></label><label className="mt-3 block text-sm">Test preview invitation<input type="password" autoComplete="off" spellCheck={false} disabled={busy} value={invitation} onChange={e=>{reset();setInvitation(e.target.value.trim())}} className="mt-1 block w-full rounded bg-zinc-800 px-3 py-2 font-mono"/></label><button type="button" disabled={busy||!key} onClick={()=>void connect()} className="mt-3 rounded bg-white px-4 py-2 font-bold text-black">Use test credentials</button>{error&&<p role="alert" className="mt-2 text-sm text-red-200">{error}</p>}</section>{creds&&<UnifiedSyncLab key={creds.account} profile={profile} creds={creds} previewProvisioning/>}</main>
}
