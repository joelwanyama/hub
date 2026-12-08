"use client";
import React,{useEffect,useState} from 'react';import {usePathname} from 'next/navigation';import {useHub} from '@/lib/store';import {SpotifyTasteModal,type UserTaste} from '@/components/SpotifyTasteModal';
export function MusicOnboarding(){const path=usePathname();const {activeProfile,hydrated}=useHub();const [open,setOpen]=useState(false);const [initial,setInitial]=useState<UserTaste|null>(null);
 useEffect(()=>{if(!hydrated||activeProfile.isKids)return;const enter=()=>{try{const key=`hub_music_asked_v1_${activeProfile.id}`;const saved=localStorage.getItem('hub_taste_v1');if(localStorage.getItem(key))return;if(saved){localStorage.setItem(key,'1');return}localStorage.setItem(key,'1');setInitial(null);setOpen(true)}catch{}};window.addEventListener('hub:enter-music',enter);if(['/browse/music','/browse/mixes','/browse/playlists','/browse/podcasts'].includes(path))enter();return()=>window.removeEventListener('hub:enter-music',enter)},[path,activeProfile.id,activeProfile.isKids,hydrated]);
 const save=(v:UserTaste)=>{try{localStorage.setItem('hub_taste_v1',JSON.stringify(v));window.dispatchEvent(new Event('hub:taste-changed'))}catch{}setOpen(false)};
 return open?<SpotifyTasteModal open initialTaste={initial} onSave={save} onClose={()=>setOpen(false)}/>:null;
}
