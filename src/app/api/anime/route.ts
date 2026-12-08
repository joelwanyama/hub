import { NextRequest, NextResponse } from 'next/server';
export async function GET(req:NextRequest) {
 const id = req.nextUrl.searchParams.get('id');
 if (!id || !/^\d{1,9}$/.test(id)) return NextResponse.json({error:'Invalid anime ID'}, {status:400});
 try {
  const res = await fetch('https://graphql.anilist.co', {method:'POST', headers:{'Content-Type':'application/json',Accept:'application/json'}, body:JSON.stringify({query:'query($id:Int!){Media(id:$id,type:ANIME){siteUrl streamingEpisodes{title url site} externalLinks{site url type} trailer{id site}}}',variables:{id:Number(id)}}), next:{revalidate:1800}});
  if (!res.ok) throw new Error('AniList unavailable');
  const data = await res.json(); const m = data.data?.Media;
  if (!m) return NextResponse.json({error:'Anime not found'},{status:404});
  const safe = (value:unknown) => { try { const u = new URL(String(value)); if (u.protocol !== 'http:' && u.protocol !== 'https:') return null; u.protocol='https:'; return u.toString(); } catch { return null; } };
  const episodes = (m.streamingEpisodes || []).map((e:{title:string;site:string;url:string})=>({...e,url:safe(e.url)})).filter((e:{url:string|null})=>e.url).slice(0,150);
  const links = (m.externalLinks || []).filter((e:{type:string})=>e.type === 'STREAMING').map((e:{site:string;url:string})=>({...e,url:safe(e.url)})).filter((e:{url:string|null})=>e.url);
  const trailer = m.trailer?.site === 'youtube' && /^[\w-]{11}$/.test(m.trailer.id) ? `https://www.youtube.com/embed/${m.trailer.id}` : null;
  return NextResponse.json({episodes,links,trailer,siteUrl:safe(m.siteUrl)});
 } catch {return NextResponse.json({error:'Anime sources are temporarily unavailable'}, {status:502});}
}
