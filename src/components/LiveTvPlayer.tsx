"use client";
import React,{useEffect,useRef,useState} from 'react';
import Hls from 'hls.js';
export function LiveTvPlayer({url,title}:{url:string;title:string}){
 const ref=useRef<HTMLVideoElement>(null);const [error,setError]=useState('');
 useEffect(()=>{const video=ref.current;if(!video)return;setError('');let hls:Hls|null=null;let safe:URL;try{safe=new URL(url);if(safe.protocol!=='https:')throw new Error('Invalid URL')}catch{setError('This stream has an invalid address.');return}
  const fail=()=>setError('This channel could not play here. It may be offline, region-locked or block browser playback. Try another channel.');
  const timer=window.setTimeout(()=>{if(video.readyState<2)fail()},20000);
  const ready=()=>{window.clearTimeout(timer);setError('')};
  video.addEventListener('error',fail);video.addEventListener('canplay',ready);
  if(video.canPlayType('application/vnd.apple.mpegurl')){video.src=safe.href;video.play().catch(()=>{});}else if(Hls.isSupported()){
   hls=new Hls({enableWorker:true});hls.on(Hls.Events.ERROR,(_event,data)=>{if(data.fatal)fail()});hls.loadSource(safe.href);hls.attachMedia(video);hls.on(Hls.Events.MANIFEST_PARSED,()=>video.play().catch(()=>{}));
  }else setError('This browser does not support this live stream format.');
  return()=>{window.clearTimeout(timer);video.removeEventListener('error',fail);video.removeEventListener('canplay',ready);hls?.destroy();video.removeAttribute('src');video.load()};
 },[url]);
 return <div className="bg-black"><video ref={ref} controls playsInline title={title} className="aspect-video w-full bg-black" />{error && <p role="alert" className="p-4 text-sm text-amber-300">{error}</p>}</div>;
}
