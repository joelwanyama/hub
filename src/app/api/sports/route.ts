import { NextResponse } from 'next/server';
import { parseHTML } from 'linkedom';

const ORIGIN='https://www.camel1.tv';
type Match={id:string;home:string;away:string;league:string;status:string;score:string|null;sourceDate:string|null;kickoff:string|null;url:string;group:'live'|'upcoming'};
export async function GET() {
 try {
  const response=await fetch(`${ORIGIN}/`,{headers:{'User-Agent':'Mozilla/5.0 (compatible; Hub sports browser)'},next:{revalidate:60},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error('Source unavailable');
  const html=await response.text();const doc=parseHTML(html).document;const matches:Match[]=[]; const seen=new Set<string>();
  // Camel renders placeholder time elements; its embedded fixture data has UTC epoch seconds.
  const kickoffById=new Map<string,string>();
  for(const m of html.matchAll(/\\"id\\":\\"([a-z0-9-]{1,80})\\",\\"match_time\\":(\d{9,11})/gi)){const seconds=Number(m[2]);if(seconds>=946684800&&seconds<=4102444800)kickoffById.set(m[1],new Date(seconds*1000).toISOString())}
  const safeLink=(href:string)=>{try{const u=new URL(href,ORIGIN);return u.origin===ORIGIN && /^\/football\/match-[a-z0-9-]+\/(?:live\/|animation\/)?[a-z0-9]+\/?$/i.test(u.pathname)?u.toString():null}catch{return null}};
  const kickoff=(el:Element)=>{const raw=el.querySelector('time')?.getAttribute('datetime')||'';return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(raw)&&Number.isFinite(Date.parse(raw))?raw:null};
  for(const el of doc.querySelectorAll('.grouped-match-item')) {
   const link=el.querySelector('a.grouped-match-item-before'), url=safeLink(link?.getAttribute('href')||'');
   const teams=[...el.querySelectorAll('.team-name h4')].map(x=>x.textContent?.trim()||'');
   const status=el.querySelector('.time-live')?.textContent?.trim()||'';
   if(!url||teams.length<2||!status||['FT','NS','AET','ENDED','CANCELLED','POSTPONED'].includes(status.toUpperCase())||seen.has(url))continue;
   seen.add(url);const scores=[...el.querySelectorAll('.team-score')].map(x=>x.textContent?.trim()||'');
   const heading=el.closest('section')?.querySelector('h2')?.textContent?.trim() || '';
   const title=link?.getAttribute('title')||''; const league=title.match(/ in the (.*?)(?:, with the current score|\.$)/)?.[1] || heading || 'Football';
   matches.push({id:url.split('/').filter(Boolean).pop()!,home:teams[0],away:teams[1],league,status,score:scores.length>=2?`${scores[0]} – ${scores[1]}`:null,sourceDate:null,kickoff:kickoff(el),url,group:'live'});
  }
  for(const el of doc.querySelectorAll('.homeMatchTeam-items')) {
   const link=el.querySelector('a.homeMatchTeam-items-before'), url=safeLink(link?.getAttribute('href')||'');
   const teams=[...el.querySelectorAll('.homeMatchTeam-items-name')].map(x=>x.textContent?.trim()||'');
   if(!url||teams.length<2||seen.has(url))continue;seen.add(url);
   const league=el.querySelector('.homeMatchTeam-items-league')?.textContent?.trim()||'Football';
   const title=link?.getAttribute('title')||'';const sourceDate=title.match(/\bon (\d{4}-\d{2}-\d{2})\b/)?.[1]||null;
   matches.push({id:url.split('/').filter(Boolean).pop()!,home:teams[0],away:teams[1],league,status:'Upcoming',score:null,sourceDate,kickoff:kickoff(el)||kickoffById.get(url.split('/').filter(Boolean).pop()!)||null,url,group:'upcoming'});
  }
  return NextResponse.json({matches, source:'Camel Live',note:'Live status is match data, not a guarantee of video.'},{headers:{'Cache-Control':'public, s-maxage=60, stale-while-revalidate=120'}});
 } catch{return NextResponse.json({matches:[],error:'Sports listings are temporarily unavailable.'},{status:502,headers:{'Cache-Control':'no-store'}})}
}
