"use client";
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {useHub} from '@/lib/store';
import {MY_LIST_CHANGED_EVENT,readSavedListForEdit} from '@/lib/myList';
import {SPORTS_FOLLOWS_EVENT,readSportsFollowsForEdit} from '@/lib/sportsFollows';

/** A profile-local shortcut, not a cloud backup or a playback-progress claim. */
export function YourHub(){
 const {activeProfile}=useHub();
 const [saved,setSaved]=useState<number|null>(null),[followed,setFollowed]=useState<number|null>(null);
 useEffect(()=>{
  const refresh=()=>{try{setSaved(readSavedListForEdit(activeProfile.id).length)}catch{setSaved(null)}try{const x=readSportsFollowsForEdit(activeProfile.id);setFollowed(x.matches.length+x.leagues.length)}catch{setFollowed(null)}};
  refresh();window.addEventListener(MY_LIST_CHANGED_EVENT,refresh);window.addEventListener(SPORTS_FOLLOWS_EVENT,refresh);window.addEventListener('focus',refresh);
  return()=>{window.removeEventListener(MY_LIST_CHANGED_EVENT,refresh);window.removeEventListener(SPORTS_FOLLOWS_EVENT,refresh);window.removeEventListener('focus',refresh)};
 },[activeProfile.id]);
 if(!saved&&!followed)return null;
 return <section aria-label="Your Hub shortcuts" className="mx-auto mt-5 max-w-[1600px] px-4 md:px-10"><div className="rounded-2xl border border-white/10 bg-gradient-to-r from-zinc-900 to-[#15151c] p-4 md:p-5"><h2 className="text-lg font-bold text-white">Your Hub</h2><p className="mt-1 text-xs text-zinc-400">Your saved picks and followed sports on this device.</p><div className="mt-3 flex flex-wrap gap-2">{!!saved&&<Link href="/my-list" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15">My List · {saved} saved →</Link>}{!!followed&&<Link href="/matches" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15">Match centre · {followed} followed →</Link>}<Link href="/history" className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15">Recently opened →</Link></div></div></section>
}
