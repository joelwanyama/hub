"use client";
type NativeMediaBridge={postMessage:(s:string)=>void};
type MediaDetails={artwork?:string;position?:number;duration?:number};
/** Publish only observed player state; the Android shell validates all metadata. */
export function reportAndroidMedia(state:'playing'|'paused'|'stop',title:string,artist='',details:MediaDetails={}){
 try{const b=(window as Window & {HubNative?:NativeMediaBridge}).HubNative;b?.postMessage(JSON.stringify({id:crypto.randomUUID(),op:'media',state,title:title.slice(0,120),artist:artist.slice(0,120),artwork:(details.artwork||'').slice(0,800),position:Number.isFinite(details.position)?details.position:0,duration:Number.isFinite(details.duration)?details.duration:0}))}catch{}
}
