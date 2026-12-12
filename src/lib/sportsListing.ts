import {safeCamelMatchUrl} from '@/lib/camel';
export type Match={id:string;home:string;away:string;league:string;status:string;score:string|null;sourceDate:string|null;kickoff:string|null;url:string;group:'live'|'upcoming'};
/** Defensive shaping only; does not verify whether a match or score is current. */
export function normalizeMatches(value:unknown):Match[]{
 if(!Array.isArray(value))throw Error('Invalid sports response');
 const result:Match[]=[],seen=new Set<string>();
 for(const entry of value.slice(0,1000)){
  if(!entry||typeof entry!=='object')continue;
  const m=entry as Record<string,unknown>;
  if(typeof m.id!=='string'||!/^[a-z0-9-]{1,80}$/i.test(m.id)||seen.has(m.id)||typeof m.home!=='string'||!m.home.trim()||typeof m.away!=='string'||!m.away.trim()||typeof m.league!=='string'||!m.league.trim()||!['live','upcoming'].includes(String(m.group)))continue;
  seen.add(m.id);
  result.push({id:m.id,home:m.home.trim().slice(0,120),away:m.away.trim().slice(0,120),league:m.league.trim().slice(0,120),status:typeof m.status==='string'&&m.status.trim()?m.status.trim().slice(0,80):m.group==='live'?'Live':'Upcoming',score:typeof m.score==='string'&&m.score.trim()?m.score.trim().slice(0,40):null,sourceDate:typeof m.sourceDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(m.sourceDate)?m.sourceDate:null,kickoff:typeof m.kickoff==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(m.kickoff)&&Number.isFinite(Date.parse(m.kickoff))?m.kickoff:null,url:safeCamelMatchUrl(typeof m.url==='string'?m.url:''),group:m.group as Match['group']});
 }
 if(value.length>0&&!result.length)throw Error('Invalid sports entries');
 return result;
}

/** Place major competitions first, without inventing fixtures. */
export function leaguePriority(name:string):number {
 const n=name.toLowerCase();
 const groups=[/premier league|english premier/,/champions league/,/la liga|primera divisi[oó]n/,/bundesliga/,/serie a(?:\b|$)/,/ligue 1/,/europa league/,/world cup/,/africa cup|caf champions/];
 const i=groups.findIndex(re=>re.test(n));return i<0?groups.length:i;
}
export function matchTime(m:Match):string {if(m.kickoff){const d=new Date(m.kickoff);if(Number.isFinite(d.getTime()))return d.toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})}return m.sourceDate||'Time unavailable'}
