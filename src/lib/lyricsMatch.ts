/** Shape YouTube labels into search terms without altering the saved track identity. */
export function lyricsQuery(title:string,artist:string){
 let a=artist.trim().replace(/\s*-\s*topic$/i,'').replace(/(?:official\s*)?vevo$/i,'').replace(/\s+(?:official|music channel)$/i,'').trim();
 let t=title.trim().replace(/\s*[\[(](?:official[^\])]*|lyrics?[^\])]*|audio[^\])]*|visuali[sz]er[^\])]*|music video[^\])]*|4k[^\])]*)[\])]\s*/gi,' ').replace(/\s*\|\s*(?:official|lyrics?|audio|visuali[sz]er).*$/i,'').replace(/\s+-\s+(?:official\s+)?(?:music\s+)?(?:video|audio|lyrics?).*$/i,'').trim();
 const parts=t.split(/\s+[–—-]\s+/);if(parts.length>=2){const first=parts.shift()!.trim(),rest=parts.join(' - ').trim();const weak=!a||/^(youtube|youtube music|various artists|creator)$/i.test(a);if(weak||similarity(first,a)>=.55){a=first;t=rest}}
 return {title:t.replace(/\s+/g,' ').slice(0,120),artist:a.replace(/\s+/g,' ').slice(0,120)};
}
function words(s:string){return s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(?:official|video|lyrics?|audio|visualizer|visualiser|music|feat|featuring|ft)\b/g,' ').replace(/[^\p{L}\p{N}]+/gu,' ').trim().split(/\s+/).filter(Boolean)}
export function similarity(a:string,b:string){const x=new Set(words(a)),y=new Set(words(b));if(!x.size||!y.size)return 0;const compact=(v:Set<string>)=>[...v].join('');if(compact(x)===compact(y))return 1;let n=0;for(const w of x)if(y.has(w))n++;return 2*n/(x.size+y.size)}
export function lyricsScore(query:{title:string;artist:string},item:{trackName?:unknown;artistName?:unknown}){
 if(typeof item.trackName!=='string'||typeof item.artistName!=='string')return -1;
 const ts=similarity(query.title,item.trackName),as=similarity(query.artist,item.artistName);
 if(ts<.5||as<.5)return -1;
 return ts*.7+as*.3;
}
