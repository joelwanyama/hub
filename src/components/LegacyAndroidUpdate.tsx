"use client";
import {useEffect,useState} from 'react';

type Bridge={postMessage:(value:string)=>void;addEventListener:(type:'message',listener:(e:MessageEvent)=>void)=>void;removeEventListener:(type:'message',listener:(e:MessageEvent)=>void)=>void};
const downloadHandoff='/api/youtube/auth?profile=hub-legacy-update-download-2026';

/** Hub 2.9 responds to screen-awake; 2.8 responds to token but not screen-awake.
 * If the bridge is missing or unresponsive, do not guess which version is installed. */
export function LegacyAndroidUpdate(){
 const [visible,setVisible]=useState(false);
 useEffect(()=>{
  if(!/\bHubAndroid\/2\b/.test(navigator.userAgent))return;
  const b=(window as Window & {HubNative?:Bridge}).HubNative;
  if(!b||typeof b.addEventListener!=='function')return;
  const tokenId=`legacy-token-${Date.now()}`,awakeId=`legacy-awake-${Date.now()}`;
  let tokenResponse=false,awakeResponse=false;
  const receive=(e:MessageEvent)=>{try{const data=JSON.parse(String(e.data));if(data.id===tokenId)tokenResponse=true;if(data.id===awakeId){awakeResponse=true;setVisible(false)}}catch{}};
  b.addEventListener('message',receive);
  try{b.postMessage(JSON.stringify({id:tokenId,op:'token'}));b.postMessage(JSON.stringify({id:awakeId,op:'screen-awake',active:false}))}catch{b.removeEventListener('message',receive);return}
  const timer=setTimeout(()=>{if(tokenResponse&&!awakeResponse)setVisible(true)},4000);
  return()=>{clearTimeout(timer);b.removeEventListener('message',receive)};
 },[]);
 if(!visible)return null;
 return <div role="dialog" aria-modal="true" aria-labelledby="legacy-update-title" style={{position:'fixed',inset:0,zIndex:10000,background:'rgba(0,0,0,.8)',display:'flex',alignItems:'center',justifyContent:'center',padding:'20px'}}>
  <div style={{width:'100%',maxWidth:420,background:'#19191f',border:'1px solid #383843',borderRadius:20,padding:24,color:'#fff',boxShadow:'0 20px 70px #0009'}}>
   <h2 id="legacy-update-title" style={{fontSize:22,fontWeight:800,margin:'0 0 12px'}}>A new Hub is ready</h2>
   <p style={{color:'#d4d4db',lineHeight:1.55,margin:'0 0 18px'}}>Download the new Hub, then uninstall this version and install the download. Your saved data in this app will be deleted, and you’ll start fresh.</p>
   <a href={downloadHandoff} style={{display:'block',textAlign:'center',textDecoration:'none',borderRadius:12,background:'#e50928',color:'white',fontWeight:700,padding:'14px 16px'}}>Download update</a>
   <button onClick={()=>setVisible(false)} style={{width:'100%',border:0,background:'transparent',color:'#babac5',padding:'14px'}}>Later</button>
  </div>
 </div>;
}
