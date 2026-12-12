"use client";
import {useCallback,useEffect,useRef,useState,type RefObject} from 'react';
import {reportAndroidMedia} from '@/lib/androidMedia';
type Player={getVideoUrl?:()=>string;playVideo:()=>void;pauseVideo:()=>void;getCurrentTime:()=>number;getDuration:()=>number;getPlayerState:()=>number;seekTo:(seconds:number,allowSeekAhead:boolean)=>void;destroy:()=>void};
type API={Player:new (target:HTMLIFrameElement,options:{events:{onReady:()=>void;onError:()=>void;onStateChange:(event:{data:number})=>void;onAutoplayBlocked:()=>void}})=>Player};
declare global {interface Window {YT?:API;onYouTubeIframeAPIReady?:()=>void;hubYoutubeApi?:Promise<API>}}
function loadApi():Promise<API>{
 if(window.YT?.Player)return Promise.resolve(window.YT);if(window.hubYoutubeApi)return window.hubYoutubeApi;
 const promise=new Promise<API>((resolve,reject)=>{let settled=false;const old=window.onYouTubeIframeAPIReady;const timer=window.setTimeout(()=>finish(false),12000);const finish=(ok:boolean)=>{if(settled)return;settled=true;clearTimeout(timer);if(ok&&window.YT?.Player)resolve(window.YT);else reject(Error('Player unavailable'))};window.onYouTubeIframeAPIReady=()=>{try{old?.()}finally{finish(true)}};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>finish(false);document.head.appendChild(script)}).catch(e=>{window.hubYoutubeApi=undefined;throw e});window.hubYoutubeApi=promise;return promise;
}
export function useYouTubePlayer(iframe:RefObject<HTMLIFrameElement|null>,enabled:boolean,onEnd:()=>void,title="YouTube",artist="",artwork=""){
 const [status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading'),[clock,setClock]=useState<number|null>(null),[blocked,setBlocked]=useState(false),[videoId,setVideoId]=useState<string|null>(null);
 const player=useRef<Player|null>(null),end=useRef(onEnd),info=useRef({title,artist,artwork});end.current=onEnd;
 const publish=useCallback((state:'playing'|'paused'|'stop')=>{let position=0,duration=0;try{position=player.current?.getCurrentTime()||0;duration=player.current?.getDuration()||0}catch{}const m=info.current;reportAndroidMedia(state,m.title,m.artist,{artwork:m.artwork,position,duration})},[]);
 const setMediaInfo=useCallback((t:string,a:string,art:string)=>{info.current={title:t,artist:a,artwork:art};try{const state=player.current?.getPlayerState();if(state===1||state===2)publish(state===1?'playing':'paused')}catch{}},[publish]);
 useEffect(()=>{if(!enabled)return;info.current={title,artist,artwork};let cancelled=false,timer=0,readyTimer=0,played=false,ended=false,lastState=-99,lastSent=0;setClock(null);setVideoId(null);setBlocked(false);setStatus('loading');
  const reportState=(state:number)=>{if(state===1){played=true;ended=false;setBlocked(false);publish('playing');lastSent=Date.now()}else if(state===2){publish('paused');lastSent=Date.now()}else if(state===0&&played&&!ended){publish('stop');ended=true;end.current()}lastState=state};
  const command=(event:Event)=>{try{const action=(event as CustomEvent).detail;if(action==='play')player.current?.playVideo();else if(action==='pause')player.current?.pauseVideo();else if(action&&typeof action==='object'&&Number.isFinite(action.seek))player.current?.seekTo(Math.max(0,action.seek),true)}catch{}};window.addEventListener('hub:media-command',command);
  loadApi().then(api=>{if(cancelled||!iframe.current)return;readyTimer=window.setTimeout(()=>{if(!cancelled)setStatus('unavailable')},12000);const instance=new api.Player(iframe.current,{events:{onReady:()=>{clearTimeout(readyTimer);if(!cancelled)setStatus('ready')},onError:()=>{clearTimeout(readyTimer);if(!cancelled){setStatus('unavailable');setClock(null)}},onStateChange:e=>{if(!cancelled)reportState(e.data)},onAutoplayBlocked:()=>{if(!cancelled)setBlocked(true)}}});player.current=instance;
   timer=window.setInterval(()=>{try{const p=player.current;if(!p)return;const state=p.getPlayerState(),t=p.getCurrentTime();if(p.getVideoUrl){try{const u=new URL(p.getVideoUrl());const v=(u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v'))||'';if(/^[A-Za-z0-9_-]{11}$/.test(v))setVideoId(old=>old===v?old:v)}catch{}}setClock([1,2,3].includes(state)&&Number.isFinite(t)&&t>=0?t:null);if(state!==lastState&&(state===0||state===1||state===2))reportState(state);else if(state===1&&Date.now()-lastSent>5000){publish('playing');lastSent=Date.now()}}catch{setClock(null)}},350)
  }).catch(()=>{if(!cancelled)setStatus('unavailable')});
  return()=>{cancelled=true;window.removeEventListener('hub:media-command',command);publish('stop');clearInterval(timer);clearTimeout(readyTimer);const old=player.current;player.current=null;window.setTimeout(()=>{try{old?.destroy()}catch{}},0)};
 },[enabled,iframe,title,artist,artwork,publish]);
 function seek(delta:number){try{const p=player.current;if(!p||status!=='ready')return;const time=p.getCurrentTime(),duration=p.getDuration();if(!Number.isFinite(time)||!Number.isFinite(duration)||duration<=0)return;p.seekTo(Math.max(0,Math.min(duration,time+delta)),true)}catch{}}
 return {status,clock,blocked,seek,videoId,setMediaInfo};
}
