"use client";
import React, { createContext, useContext, useEffect, useState } from 'react';

type InstallEvent = Event & {prompt:()=>Promise<void>; userChoice:Promise<{outcome:'accepted'|'dismissed'}>};
type PwaContext = {install:()=>Promise<void>; canPrompt:boolean; installed:boolean; message:string};
const Context=createContext<PwaContext>({install:async()=>{},canPrompt:false,installed:false,message:''});
export function PwaProvider({children}:{children:React.ReactNode}){
 const [prompt,setPrompt]=useState<InstallEvent|null>(null);
 const [installed,setInstalled]=useState(false);
 const [message,setMessage]=useState('');
 useEffect(()=>{
  const check=()=>setInstalled(window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & {standalone?:boolean}).standalone===true);
  const onPrompt=(e:Event)=>{e.preventDefault();setPrompt(e as InstallEvent)};
  const onInstalled=()=>{setPrompt(null);setInstalled(true);setMessage('Hub was installed.')};
  const media=window.matchMedia('(display-mode: standalone)');check();
  window.addEventListener('beforeinstallprompt',onPrompt);window.addEventListener('appinstalled',onInstalled);media.addEventListener('change',check);
  if('serviceWorker' in navigator && window.isSecureContext)navigator.serviceWorker.register('/sw.js').catch(()=>console.warn('Hub offline support could not be registered.'));
  return()=>{window.removeEventListener('beforeinstallprompt',onPrompt);window.removeEventListener('appinstalled',onInstalled);media.removeEventListener('change',check)};
 },[]);
 const install=async()=>{if(!prompt)return;try{await prompt.prompt();const result=await prompt.userChoice;setMessage(result.outcome==='accepted'?'Installation requested.':'Installation dismissed. You can try again from your browser menu.');}catch{setMessage('Please use your browser’s install or Add to Home Screen menu.')}finally{setPrompt(null)}};
 return <Context.Provider value={{install,canPrompt:!!prompt,installed,message}}>{children}</Context.Provider>;
}
export const usePwa=()=>useContext(Context);
