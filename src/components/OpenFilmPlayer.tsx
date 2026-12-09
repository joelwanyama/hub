"use client";
import React,{useRef,useState} from 'react';
import {useNativeMedia} from './useNativeMedia';
export function OpenFilmPlayer({url,title,artwork}:{url:string;title:string;artwork:string}){
 const ref=useRef<HTMLVideoElement>(null),[audioOnly,setAudioOnly]=useState(false),[error,setError]=useState('');
 useNativeMedia(ref,title,artwork);
 async function pip(){try{const v=ref.current;if(!v)return;if(document.pictureInPictureElement===v)await document.exitPictureInPicture();else await v.requestPictureInPicture()}catch{setError('Picture-in-picture is unavailable on this device.')}}
 return <div className="bg-black"><div className="relative aspect-video w-full bg-zinc-950"><video ref={ref} controls playsInline autoPlay poster={artwork||undefined} src={url} onError={()=>setError('This film is unavailable right now.')} className={`h-full w-full ${audioOnly?'opacity-0 pointer-events-none':''}`}/>{audioOnly&&<div className="pointer-events-none absolute inset-0 flex items-center justify-center text-zinc-300">Listening to {title}</div>}</div><div className="flex flex-wrap gap-2 p-3"><button onClick={()=>setAudioOnly(x=>!x)} className="rounded bg-zinc-800 px-3 py-2 text-xs font-semibold">{audioOnly?'Show video':'Listen only'}</button>{typeof document!=='undefined'&&document.pictureInPictureEnabled&&<button onClick={pip} className="rounded bg-zinc-800 px-3 py-2 text-xs font-semibold">Picture-in-picture</button>}</div>{error&&<p role="status" className="p-3 text-sm text-amber-300">{error}</p>}<p className="px-3 pb-3 text-xs text-zinc-400">Big Buck Bunny © 2008 Blender Foundation · <a className="underline" href="https://peach.blender.org/about/" target="_blank" rel="noreferrer">CC BY 3.0</a></p></div>
}
