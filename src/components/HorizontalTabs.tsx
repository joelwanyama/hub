"use client";
import React,{useCallback,useEffect,useRef,useState} from 'react';
/** Scroll affordances are shown only while there are tabs off-screen. */
export function HorizontalTabs({children,label,role='navigation',className=''}:{children:React.ReactNode;label:string;role?:'navigation'|'group';className?:string}){
 const ref=useRef<HTMLDivElement>(null);const [left,setLeft]=useState(false),[right,setRight]=useState(false);
 const update=useCallback(()=>{const el=ref.current;if(el){setLeft(el.scrollLeft>2);setRight(el.scrollLeft+el.clientWidth<el.scrollWidth-2)}},[]);
 useEffect(()=>{const el=ref.current;if(!el)return;update();const ro=new ResizeObserver(update);ro.observe(el);Array.from(el.children).forEach(child=>ro.observe(child));window.addEventListener('resize',update);return()=>{ro.disconnect();window.removeEventListener('resize',update)}},[update,children]);
 const scroll=(dir:number)=>ref.current?.scrollBy({left:dir*Math.max(160,(ref.current?.clientWidth||200)*.7),behavior:'smooth'});
 return <div role={role} aria-label={label} className={`relative flex min-w-0 items-start ${className}`}>
 {left&&<button type="button" aria-label={`Scroll ${label} left`} onClick={()=>scroll(-1)} className="absolute left-0 top-0 z-10 h-10 w-10 rounded-full border border-white/20 bg-zinc-900/95 text-xl font-bold text-white shadow-lg">‹</button>}
 <div ref={ref} onScroll={update} className="flex min-w-0 flex-1 gap-2 overflow-x-auto no-scrollbar pb-3 scroll-smooth">{children}</div>
 {right&&<div className="absolute right-0 top-0 z-10 flex h-10 items-center bg-gradient-to-l from-[#0b0b0f] via-[#0b0b0f]/95 to-transparent pl-5"><button type="button" aria-label={`Scroll ${label} right`} onClick={()=>scroll(1)} className="h-9 w-9 rounded-full border border-white/30 bg-zinc-800 text-xl font-bold leading-none text-white shadow-lg">›</button></div>}
 </div>
}
