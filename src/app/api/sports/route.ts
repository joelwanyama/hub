import { NextResponse } from 'next/server';
import { parseHTML } from 'linkedom';

const ORIGIN='https://www.camel1.tv';
type Match={id:string;home:string;away:string;league:string;status:string;score:string|null;sourceDate:string|null;url:string;group:'live'|'upcoming'};
export async function GET() {
 try {
  const response=await fetch(`${ORIGIN}/`,{headers:{'User-Agent':'Mozilla/5.0 (compatible; Hub sports browser)'},next:{revalidate:60},signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error('Source unavailable');
  const doc=parseHTML(await response.text()).document;const matches:Match[]=[]; const seen=new Set<string>();
  const safeLink=(href:string)=>{try{const u=new URL(href,ORIGIN);return u.origin===ORIGIN && /^\/football\/match-[a-z0-9-]+\/(?:live\/|animation\/)?[a-z0-9]+\/?$/i.test(u.pathname)?u.toString():null}catch{return null}};
  for(const el of doc.querySelectorAll('.grouped-match-item')) {
   const link=el.querySelector('a.grouped-match-item-before'), url=safeLink(link?.getAttribute('href')||'');
   const teams=[...el.querySelectorAll('.team-name h4')].map(x=>x.textContent?.trim()||'');
   const status=el.querySelector('.time-live')?.textContent?.trim()||'';
   if(!url||teams.length<2||!status||['FT','NS','AET','ENDED','CANCELLED','POSTPONED'].includes(status.toUpperCase())||seen.has(url))continue;
   seen.add(url);const scores=[...el.querySelectorAll('.team-score')].map(x=>x.textContent?.trim()||'');
   const heading=el.closest('section')?.querySelector('h2')?.textContent?.trim() || '';
   const title=link?.getAttribute('title')||''; const league=title.match(/ in the (.*?)(?:, with the current score|\.$)/)?.[1] || heading || 'Football';
   matches.push({id:url.split('/').filter(Boolean).pop()!,home:teams[0],away:teams[1],league,status,score:scores.length>=2?`${scores[0]} – ${scores[1]}`:null,sourceDate:null,url,group:'live'});
  }
  for(const el of doc.querySelectorAll('.homeMatchTeam-items')) {
   const link=el.querySelector('a.homeMatchTeam-items-before'), url=safeLink(link?.getAttribute('href')||'');
   const teams=[...el.querySelectorAll('.homeMatchTeam-items-name')].map(x=>x.textContent?.trim()||'');
   if(!url||teams.length<2||seen.has(url))continue;seen.add(url);
   const league=el.querySelector('.homeMatchTeam-items-league')?.textContent?.trim()||'Football';
   const title=link?.getAttribute('title')||'';const sourceDate=title.match(/\bon (\d{4}-\d{2}-\d{2})\b/)?.[1]||null;
   matches.push({id:url.split('/').filter(Boolean).pop()!,home:teams[0],away:teams[1],league,status:'Upcoming',score:null,sourceDate,url,group:'upcoming'});
  }
  return NextResponse.json({matches, source:'Camel Live',note:'Live status is match data, not a guarantee of video.'},{headers:{'Cache-Control':'public, s-maxage=60, stale-while-revalidate=120'}});
 } catch{return NextResponse.json({matches:[],error:'Sports listings are temporarily unavailable.'},{status:502,headers:{'Cache-Control':'no-store'}})}
}
