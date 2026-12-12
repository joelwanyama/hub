"use client";
import {useEffect} from 'react';
import {useHub} from '@/lib/store';
import {getSavedList} from '@/lib/myList';
// Browser alerts run only while Hub is open. They are opt-in and deduplicated per profile.
export function ContentNotifications(){
 const {activeProfile}=useHub();
 useEffect(()=>{let stopped=false,busy=false;const enabled=()=>!stopped&&localStorage.getItem('hub_push_active_v1')!=='1'&&typeof Notification!=='undefined'&&Notification.permission==='granted'&&localStorage.getItem(`hub_content_alerts_${activeProfile.id}`)==='1';async function check(){
  if(busy||!enabled())return;
  const ids=getSavedList(activeProfile.id).map(i=>i.id).filter(id=>/^tmdb-(movie|tv|anime)-\d+$/.test(id)).slice(0,12);if(!ids.length)return;busy=true;
  try{const r=await fetch('/api/updates',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids})});if(!r.ok||!enabled())return;const data=await r.json();if(!enabled())return;const key=`hub_alert_seen_${activeProfile.id}`;let seen:string[]=[];try{const parsed=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(parsed))seen=parsed}catch{};
   for(const u of (data.updates||[])){if(!enabled())break;const date=new Date(`${u.date}T12:00:00Z`).getTime(),delta=date-Date.now();const stamp=`${u.id}:${u.date}:${u.episode?.season||0}:${u.episode?.number||0}`;if(!Number.isFinite(date)||delta < -7*86400000||delta > 7*86400000||seen.includes(stamp))continue;
    const body=u.episode?`S${u.episode.season} E${u.episode.number} · ${u.date}`:`Release date · ${u.date}`;let delivered=false;
    try{const reg=await navigator.serviceWorker?.getRegistration();if(!enabled())break;if(reg){await reg.showNotification(u.title,{body,tag:`hub-${stamp}`,icon:'/icons/icon-192.png',data:{url:'/my-list'}});delivered=true}else{new Notification(u.title,{body,tag:`hub-${stamp}`,icon:'/icons/icon-192.png'});delivered=true}}catch{}
    if(delivered)seen.push(stamp);
   }if(!stopped)localStorage.setItem(key,JSON.stringify(seen.slice(-200)));
  }catch{}finally{busy=false}
 }
 const timer=window.setInterval(check,30*60*1000);window.addEventListener('focus',check);window.addEventListener('hub:alerts-changed',check);check();return()=>{stopped=true;clearInterval(timer);window.removeEventListener('focus',check);window.removeEventListener('hub:alerts-changed',check)}
 },[activeProfile.id]);return null;
}
