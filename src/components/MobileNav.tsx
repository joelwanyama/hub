"use client";
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {House,Compass,BookmarkSimple,MagnifyingGlass} from '@phosphor-icons/react';
const links=[{href:'/',label:'Home',Icon:House},{href:'/browse',label:'Explore',Icon:Compass},{href:'/my-list',label:'My List',Icon:BookmarkSimple},{href:'/search',label:'Search',Icon:MagnifyingGlass}];
export function MobileNav(){const path=usePathname();return <nav aria-label="Quick navigation" className="fixed bottom-0 inset-x-0 z-40 md:hidden border-t border-white/10 bg-[#0b0b0f]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"><div className="grid grid-cols-4 h-14">{links.map(({href,label,Icon})=>{const current=href==='/'?path==='/':href==='/browse'?(path==='/browse'||path.startsWith('/browse/')||['/sports','/matches','/live-tv','/collections'].some(p=>path===p||path.startsWith(p+'/'))):path===href;return <Link href={href} key={href} aria-current={current?'page':undefined} className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${current?'text-white':'text-zinc-400'}`}><Icon size={21} weight={current?'fill':'regular'}/>{label}</Link>})}</div></nav>}
