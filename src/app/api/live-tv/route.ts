import {NextRequest,NextResponse} from 'next/server';
import {createHash} from 'node:crypto';
const COUNTRIES = new Set(['ug','ke','tz','rw','za','ng','gh','us','gb','ca','in','fr','de','es','br','jp','au','ae']);
const CATEGORIES = new Set(['news','sports','movies','series','entertainment','music','kids','documentary','general','education','culture','religious','business','travel','comedy','science','animation']);
export async function GET(req:NextRequest){
 const country=req.nextUrl.searchParams.get('country') || 'world';const category=req.nextUrl.searchParams.get('category') || 'all';
 if(country!=='world'&&!COUNTRIES.has(country))return NextResponse.json({error:'Invalid country'},{status:400});
 if(category!=='all'&&!CATEGORIES.has(category))return NextResponse.json({error:'Invalid category'},{status:400});
 const path=country==='world' ? category==='all'?'index.m3u':`categories/${category}.m3u` : `countries/${country}.m3u`;
 try {
  const response=await fetch(`https://iptv-org.github.io/iptv/${path}`,{next:{revalidate:1800},signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw new Error('Playlist unavailable');
  const text=await response.text();if(text.length>12_000_000)throw new Error('Playlist too large');
  const items=[];const seen=new Set<string>();let meta='';let blocked=false;
  for(const raw of text.split(/\r?\n/)){
   const line=raw.trim();if(line.startsWith('#EXTINF:')){meta=line;blocked=false;continue}
   if(line.startsWith('#EXTVLCOPT:')||line.startsWith('#KODIPROP:')){blocked=true;continue}
   if(!meta||!line||line.startsWith('#'))continue;
   try {
    const url=new URL(line);if(blocked||url.protocol!=='https:'||url.username||url.password){meta='';continue;}
    const get=(key:string)=>meta.match(new RegExp(`${key}="([^"]*)"`,'i'))?.[1]||'';
    const name=meta.slice(meta.indexOf(',')+1).trim();const group=get('group-title')||'General';
    if(!name||/adult|xxx|nsfw/i.test(`${name} ${group}`)){meta='';continue}
    if(country!=='world'&&category!=='all'&&!group.toLowerCase().split(';').map(s=>s.trim()).includes(category)){meta='';continue}
    if(!/\.m3u8(?:$|[?#])/i.test(url.href)){meta='';continue}
    const id=createHash('sha256').update(url.href).digest('hex').slice(0,20);if(seen.has(id)){meta='';continue}seen.add(id);
    const rawLogo=get('tvg-logo');let logo='';try{const u=new URL(rawLogo);if(u.protocol==='https:')logo=u.href}catch{}
    items.push({id:`livetv-${id}`,title:name,logo,categories:group.split(';').map(s=>s.trim()).filter(Boolean),url:url.href});
   }catch{}meta='';
  }
  return NextResponse.json({items,count:items.length,source:'iptv-org',country,category},{headers:{'Cache-Control':'public, s-maxage=1800, stale-while-revalidate=3600'}});
 }catch{return NextResponse.json({error:'Live TV listings are temporarily unavailable.',items:[]},{status:502,headers:{'Cache-Control':'no-store'}})}
}
