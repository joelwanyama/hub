"use client";
import {HorizontalTabs} from './HorizontalTabs';
import Link from 'next/link';import {usePathname} from 'next/navigation';
const sections=[
 {test:(p:string)=>['music','mixes','playlists','podcasts'].some(x=>p===`/browse/${x}`)||p==='/youtube-library',label:'Music sections',links:[['Tracks','/browse/music'],['DJ Mixes','/browse/mixes'],['Playlists','/browse/playlists'],['Podcasts','/browse/podcasts'],['YouTube Library','/youtube-library']]},
 {test:(p:string)=>['films','series','anime','new-popular'].some(x=>p===`/browse/${x}`)||p==='/episodes',label:'Watch sections',links:[['Films','/browse/films'],['Series','/browse/series'],['Anime','/browse/anime'],['New & Popular','/browse/new-popular'],['My episodes','/episodes']]},
 {test:(p:string)=>p==='/sports'||p==='/matches'||p==='/collections/wrestling',label:'Sports sections',links:[['Live channels','/sports'],['Matches','/matches'],['Wrestling','/collections/wrestling']]},
 {test:(p:string)=>p==='/collections/stem'||p==='/collections/natgeo',label:'Explore sections',links:[['STEM','/collections/stem'],['Nat Geo','/collections/natgeo']]},
 ];
export function SectionNav(){const path=usePathname();const sec=sections.find(x=>x.test(path));if(!sec)return null;return <div className="relative z-20 mx-auto max-w-[1600px] px-4 md:px-10 pt-20 -mb-20"><HorizontalTabs label={sec.label}>{sec.links.map(([label,href])=><Link href={href} key={href} aria-current={path===href?'page':undefined} className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${path===href?'bg-white text-black':'bg-zinc-800/95 text-zinc-200 hover:bg-zinc-700'}`}>{label}</Link>)}</HorizontalTabs></div>}
