"use client";
import React from 'react';
import Link from 'next/link';
import {usePwa} from '@/components/PwaProvider';
export default function InstallPage(){
 const {install,canPrompt,installed,message}=usePwa();
 return <div className="min-h-screen bg-[#0b0b0f] px-4 md:px-10 pt-24 pb-16 text-white"><div className="max-w-2xl mx-auto">
  <div className="flex items-center gap-4"><img src="/icons/icon-192.png" width="72" height="72" alt="Hub H icon" className="rounded-2xl border border-white/10"/><div><p className="text-xs font-bold uppercase tracking-widest text-red-400">Hub app</p><h1 className="mt-1 text-3xl font-extrabold">Install Hub</h1></div></div>
  <p className="mt-6 text-zinc-300 leading-relaxed">Add Hub to your home screen for quick access in its own app window. Streams and live scores still need an internet connection.</p>
  {installed ? <p className="mt-6 rounded-lg bg-green-900/30 p-4 text-sm text-green-300">Hub is open in app mode.</p> : canPrompt ? <button onClick={install} className="mt-6 rounded-md bg-red-700 px-6 py-3 font-bold hover:bg-red-600">Install Hub</button> : <p className="mt-6 rounded-lg border border-white/10 bg-zinc-900 p-4 text-sm text-zinc-300">Use your browser’s install or Add to Home Screen menu. The install button appears only when your browser makes it available.</p>}
  {message && <p role="status" className="mt-3 text-sm text-zinc-300">{message}</p>}
  <div className="mt-8 grid gap-4 sm:grid-cols-2"><section className="rounded-xl border border-white/10 bg-zinc-900 p-5"><h2 className="font-bold">Android / desktop</h2><p className="mt-2 text-sm leading-relaxed text-zinc-400">In Chrome, Brave or Edge, open the browser menu and choose Install app or Add to Home screen. Menu wording varies by browser.</p></section><section className="rounded-xl border border-white/10 bg-zinc-900 p-5"><h2 className="font-bold">iPhone / iPad</h2><p className="mt-2 text-sm leading-relaxed text-zinc-400">In Safari, tap Share, then Add to Home Screen. If shown, choose Open as Web App and tap Add.</p></section></div>
  <p className="mt-6 text-xs leading-relaxed text-zinc-500">Installing Hub doesn’t install Brave or change another site’s embedding permissions. Some third-party links may open outside Hub, depending on your device.</p>
  <Link href="/" className="mt-8 inline-block text-sm text-zinc-400 underline">← Back to Hub</Link>
 </div></div>;
}
