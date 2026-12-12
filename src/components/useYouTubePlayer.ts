"use client";
import {useEffect,useRef,useState,type RefObject} from 'react';
type Player={getCurrentTime:()=>number;getDuration:()=>number;getPlayerState:()=>number;seekTo:(seconds:number,allowSeekAhead:boolean)=>void;destroy:()=>void};
type API={Player:new (target:HTMLIFrameElement,options:{events:{onReady:()=>void;onError:()=>void;onStateChange:(event:{data:number})=>void;onAutoplayBlocked:()=>void}})=>Player};
declare global {interface Window {YT?:API;onYouTubeIframeAPIReady?:()=>void;hubYoutubeApi?:Promise<API>}}
function loadApi():Promise<API>{
 if(window.YT?.Player)return Promise.resolve(window.YT);if(window.hubYoutubeApi)return window.hubYoutubeApi;
 const promise=new Promise<API>((resolve,reject)=>{let settled=false;const old=window.onYouTubeIframeAPIReady;const timer=window.setTimeout(()=>finish(false),12000);const finish=(ok:boolean)=>{if(settled)return;settled=true;clearTimeout(timer);if(ok&&window.YT?.Player)resolve(window.YT);else reject(Error('Player unavailable'))};window.onYouTubeIframeAPIReady=()=>{try{old?.()}finally{finish(true)}};const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;script.onerror=()=>finish(false);document.head.appendChild(script)}).catch(e=>{window.hubYoutubeApi=undefined;throw e});window.hubYoutubeApi=promise;return promise;
}
export function useYouTubePlayer(iframe:RefObject<HTMLIFrameElement|null>,enabled:boolean,onEnd:()=>void){
 const [status,setStatus]=useState<'loading'|'ready'|'unavailable'>('loading'),[clock,setClock]=useState<number|null>(null),[blocked,setBlocked]=useState(false);const player=useRef<Player|null>(null),end=useRef(onEnd);end.current=onEnd;
 useEffect(()=>{if(!enabled)return;let cancelled=false,timer=0,readyTimer=0,played=false,ended=false;setClock(null);setBlocked(false);setStatus('loading');
  loadApi().then(api=>{if(cancelled||!iframe.current)return;readyTimer=window.setTimeout(()=>{if(!cancelled)setStatus('unavailable')},12000);const instance=new api.Player(iframe.current,{events:{onReady:()=>{clearTimeout(readyTimer);if(!cancelled)setStatus('ready')},onError:()=>{clearTimeout(readyTimer);if(!cancelled){setStatus('unavailable');setClock(null)}},onStateChange:e=>{if(cancelled)return;if(e.data===1){played=true;ended=false;setBlocked(false)}else if(e.data===0&&played&&!ended){ended=true;end.current()}},onAutoplayBlocked:()=>{if(!cancelled)setBlocked(true)}}});player.current=instance;timer=window.setInterval(()=>{try{const p=player.current;if(!p)return;const state=p.getPlayerState(),t=p.getCurrentTime();setClock([1,2,3].includes(state)&&Number.isFinite(t)&&t>=0?t:null)}catch{setClock(null)}},350)}).catch(()=>{if(!cancelled)setStatus('unavailable')});
  return()=>{cancelled=true;clearInterval(timer);clearTimeout(readyTimer);const old=player.current;player.current=null;window.setTimeout(()=>{try{old?.destroy()}catch{}},0)};
 },[enabled,iframe]);
 function seek(delta:number){try{const p=player.current;if(!p||status!=='ready')return;const time=p.getCurrentTime(),duration=p.getDuration();if(!Number.isFinite(time)||!Number.isFinite(duration)||duration<=0)return;p.seekTo(Math.max(0,Math.min(duration,time+delta)),true)}catch{}}
 return {status,clock,blocked,seek};
}
