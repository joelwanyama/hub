export type LyricLine={time:number;text:string};
/** Parse line-synchronised LRC, including multiple timestamps and optional global offset. */
export function parseLrc(input:string):LyricLine[]{
 const lines:LyricLine[]=[];const text=input.slice(0,100000);const offset=Number(text.match(/^\[offset:([+-]?\d{1,7})\]\s*$/im)?.[1]||0)/1000;
 for(const raw of text.split(/\r?\n/).slice(0,3000)){
  const stamps=[...raw.matchAll(/\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/g)];if(!stamps.length)continue;
  const content=raw.replace(/\[(\d{1,3}):([0-5]\d)(?:[.:](\d{1,3}))?\]/g,'').trim().slice(0,1000);if(!content)continue;
  for(const stamp of stamps){const fraction=stamp[3]?Number(`0.${stamp[3]}`):0;lines.push({time:Math.max(0,Number(stamp[1])*60+Number(stamp[2])+fraction+offset),text:content})}
 }
 return lines.sort((a,b)=>a.time-b.time).slice(0,3000);
}
export function activeLyricIndex(lines:LyricLine[],time:number){let lo=0,hi=lines.length-1,result=-1;while(lo<=hi){const mid=(lo+hi)>>1;if(lines[mid].time<=time){result=mid;lo=mid+1}else hi=mid-1}return result}
