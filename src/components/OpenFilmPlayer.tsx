"use client";
import React,{useEffect,useRef,useState} from 'react';
import {useHub} from '@/lib/store';
import {clearNativeProgress,formatPosition,nativeProgressFor,saveNativeProgress,startNativeProgressSession,type NativeProgress} from '@/lib/nativeProgress';
import {useNativeMedia} from './useNativeMedia';
const ID='open-film-big-buck-bunny';
export function OpenFilmPlayer({url,title,artwork}:{url:string;title:string;artwork:string}){
 const {activeProfile}=useHub();
 const profileId=useRef(activeProfile.id).current;
 const ref=useRef<HTMLVideoElement>(null),pendingRef=useRef(false),[audioOnly,setAudioOnly]=useState(false),[error,setError]=useState(''),[metadataReady,setMetadataReady]=useState(false);
 const [resume,setResume]=useState<NativeProgress|null>(()=>nativeProgressFor(profileId)[ID]||null);
 const lastSaved=useRef(0);pendingRef.current=!!resume;
 useNativeMedia(ref,title,artwork);
 useEffect(()=>{const v=ref.current;if(!v)return;startNativeProgressSession(profileId,ID);
  const save=()=>{if(!pendingRef.current&&!v.ended)saveNativeProgress(profileId,ID,v.currentTime,v.duration)};
  const time=()=>{if(Date.now()-lastSaved.current>=5000){lastSaved.current=Date.now();save()}};
  const ended=()=>clearNativeProgress(profileId,ID);
  const hidden=()=>{if(document.visibilityState==='hidden')save()};
  v.addEventListener('timeupdate',time);v.addEventListener('pause',save);v.addEventListener('seeked',save);v.addEventListener('ended',ended);window.addEventListener('pagehide',save);document.addEventListener('visibilitychange',hidden);
  return()=>{save();v.removeEventListener('timeupdate',time);v.removeEventListener('pause',save);v.removeEventListener('seeked',save);v.removeEventListener('ended',ended);window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',hidden)};
 },[profileId]);
 const choose=(position:number)=>{const v=ref.current;if(!v)return;if(position===0)clearNativeProgress(profileId,ID);pendingRef.current=false;setResume(null);try{v.currentTime=position}catch{setError('Could not seek to the saved position; playback starts from the beginning.');try{v.currentTime=0}catch{}}v.play().catch(()=>setError('Tap play on the video to continue.'))};
 const metadata=()=>{setMetadataReady(true);const v=ref.current;if(!v||!resume)return;if(!Number.isFinite(v.duration)||resume.position>=v.duration-20||Math.abs(v.duration-resume.duration)>Math.max(30,v.duration*0.1)){clearNativeProgress(profileId,ID);pendingRef.current=false;setResume(null);v.play().catch(()=>{})}};
 async function pip(){try{const v=ref.current;if(!v)return;if(document.pictureInPictureElement===v)await document.exitPictureInPicture();else await v.requestPictureInPicture()}catch{setError('Picture-in-picture is unavailable on this device.')}}
 return <div className="bg-black"><div className="relative aspect-video w-full bg-zinc-950"><video ref={ref} controls playsInline autoPlay={!resume} poster={artwork||undefined} src={url} onLoadedMetadata={metadata} onError={()=>setError('This film is unavailable right now.')} className={`h-full w-full ${audioOnly?'opacity-0 pointer-events-none':''}`}/>{audioOnly&&<div className="pointer-events-none absolute inset-0 flex items-center justify-center text-zinc-300">Listening to {title}</div>}{resume&&<div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/90 p-4 text-center"><p className="text-sm text-white">Continue from {formatPosition(resume.position)}?</p><div className="flex flex-wrap justify-center gap-2"><button type="button" disabled={!metadataReady} onClick={()=>choose(resume.position)} className="disabled:opacity-50 rounded bg-white px-4 py-2 text-sm font-bold text-black">Resume at {formatPosition(resume.position)}</button><button type="button" onClick={()=>choose(0)} className="rounded bg-zinc-700 px-4 py-2 text-sm font-bold text-white">Start from beginning</button></div><p className="text-xs text-zinc-400">Position saved on this device for {activeProfile.name}.</p></div>}</div><div className="flex flex-wrap gap-2 p-3"><button onClick={()=>setAudioOnly(x=>!x)} className="rounded bg-zinc-800 px-3 py-2 text-xs font-semibold">{audioOnly?'Show video':'Listen only'}</button>{typeof document!=='undefined'&&document.pictureInPictureEnabled&&<button onClick={pip} className="rounded bg-zinc-800 px-3 py-2 text-xs font-semibold">Picture-in-picture</button>}</div>{error&&<p role="status" className="p-3 text-sm text-amber-300">{error}</p>}<p className="px-3 pb-3 text-xs text-zinc-400">Big Buck Bunny © 2008 Blender Foundation · <a className="underline" href="https://peach.blender.org/about/" target="_blank" rel="noreferrer">CC BY 3.0</a></p></div>
}
