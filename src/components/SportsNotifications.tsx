"use client";
import {useEffect} from 'react';
import {useHub} from '@/lib/store';
import {readSportsFollows,SPORTS_FOLLOWS_EVENT} from '@/lib/sportsFollows';
type Match={id:string;home:string;away:string;league:string;group:'live'|'upcoming';score:string|null};
// Foreground-only fallback. Closed-app delivery needs a separate Web Push service.
export function SportsNotifications(){const {activeProfile}=useHub();useEffect(()=>{let cancelled=false,busy=false;async function check(){
 if(busy||localStorage.getItem('hub_push_active_v1')==='1'||typeof Notification==='undefined'||Notification.permission!=='granted'||localStorage.getItem(`hub_content_alerts_${activeProfile.id}`)!=='1')return;
 const follow=readSportsFollows(activeProfile.id);if(!follow.matches.length&&!follow.leagues.length)return;busy=true;
 try{const r=await fetch('/api/sports',{cache:'no-store'});if(!r.ok||cancelled)return;const d=await r.json();if(typeof d.updatedAt==='string'&&(!Number.isFinite(Date.parse(d.updatedAt))||Date.now()-Date.parse(d.updatedAt)>180000))return;if(!Array.isArray(d.matches))return;const key=`hub_sports_seen_v1_${activeProfile.id}`;let seen:Record<string,{group:string;score:string|null}>={};try{seen=JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{};
  const found=(d.matches as Match[]).filter(m=>m && typeof m.id==='string'&&(follow.matches.includes(m.id)||follow.leagues.includes(m.league))).slice(0,200);
  for(const m of found){if(cancelled||localStorage.getItem('hub_content_alerts_'+activeProfile.id)!=='1'||localStorage.getItem('hub_push_active_v1')==='1')break;const previous=seen[m.id];let body='';if(previous&&m.group==='live'&&previous.group==='upcoming')body=`Match is live${m.score?` · ${m.score}`:''}`;else if(previous&&m.group==='live'&&m.score&&previous.score&&m.score!==previous.score)body=`Score update · ${m.score}`;
   if(body){try{const reg=await navigator.serviceWorker?.getRegistration();if(cancelled||localStorage.getItem('hub_content_alerts_'+activeProfile.id)!=='1'||localStorage.getItem('hub_push_active_v1')==='1')break;if(reg)await reg.showNotification(`${m.home} vs ${m.away}`,{body,tag:`hub-match-${m.id}`,icon:'/icons/icon-192.png',data:{url:'/matches'}});else new Notification(`${m.home} vs ${m.away}`,{body,tag:`hub-match-${m.id}`,icon:'/icons/icon-192.png'})}catch{}}
   seen[m.id]={group:m.group,score:m.score};
  }localStorage.setItem(key,JSON.stringify(Object.fromEntries(Object.entries(seen).slice(-300))));
 }catch{}finally{busy=false}
 }
 const timer=window.setInterval(check,60000);window.addEventListener('focus',check);window.addEventListener(SPORTS_FOLLOWS_EVENT,check);window.addEventListener('hub:alerts-changed',check);check();return()=>{cancelled=true;clearInterval(timer);window.removeEventListener('focus',check);window.removeEventListener(SPORTS_FOLLOWS_EVENT,check);window.removeEventListener('hub:alerts-changed',check)}
 },[activeProfile.id]);return null}
