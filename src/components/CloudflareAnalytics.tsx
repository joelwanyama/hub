"use client";
import {useEffect} from 'react';

// This is Cloudflare's public site identifier, not an API credential.
const SITE_TOKEN='8b227e2ebe2c441b89995a19ea41ad23';
export function CloudflareAnalytics(){
 useEffect(()=>{
  if(location.hostname!=='hub-cloudflare.hub-2d4.workers.dev'||document.getElementById('cloudflare-web-analytics'))return;
  const script=document.createElement('script');
  script.id='cloudflare-web-analytics';script.type='module';
  script.src='https://static.cloudflareinsights.com/beacon.min.js';
  script.setAttribute('data-cf-beacon',JSON.stringify({token:SITE_TOKEN}));
  document.body.appendChild(script);
 },[]);
 return null;
}
