"use client";
type NativeMediaBridge={postMessage:(s:string)=>void};
/** Only actual player callbacks may publish state to the Android media controls. */
export function reportAndroidMedia(state:'playing'|'paused'|'stop',title:string,artist=''){
 try{const b=(window as Window & {HubNative?:NativeMediaBridge}).HubNative;b?.postMessage(JSON.stringify({id:crypto.randomUUID(),op:'media',state,title:title.slice(0,120),artist:artist.slice(0,120)}))}catch{}
}
