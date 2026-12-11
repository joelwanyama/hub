"use client";
import React,{useEffect,useState} from 'react';
import {safeCamelMatchUrl} from '@/lib/camel';
import {isResearchPreview} from '@/lib/runtime';

/** Research Android builds can request a Brave Custom Tab; all others use a normal link. */
export function CamelLink({url,children,className}:{url:string;children:React.ReactNode;className?:string}) {
  const [androidPreview,setAndroidPreview]=useState(false);
  useEffect(()=>setAndroidPreview(isResearchPreview() && /Android/i.test(navigator.userAgent)),[]);
  const safe=safeCamelMatchUrl(url);
  const path=new URL(safe).pathname;
  const intent=`intent://camel/open?path=${encodeURIComponent(path)}#Intent;scheme=hubresearchpreview;package=com.hub.researchpreview;S.browser_fallback_url=${encodeURIComponent(safe)};end`;
  return <a href={androidPreview?intent:safe} target={androidPreview?'_self':'_blank'} rel="noopener noreferrer" className={className}>{children}</a>;
}
