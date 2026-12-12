import {NextRequest,NextResponse} from 'next/server';
/** Only public video IDs are accepted; never fetch an arbitrary caller-supplied URL. */
export async function GET(req:NextRequest){
 const id=req.nextUrl.searchParams.get('video')||'';
 if(!/^[A-Za-z0-9_-]{11}$/.test(id))return NextResponse.json({error:'Invalid video.'},{status:400});
 try{const query=new URLSearchParams({url:`https://www.youtube.com/watch?v=${id}`,format:'json'});const r=await fetch(`https://www.youtube.com/oembed?${query}`,{headers:{'User-Agent':'Hub/1.0'},signal:AbortSignal.timeout(10000),next:{revalidate:3600}});if(!r.ok)throw Error();const d=await r.json();if(typeof d.title!=='string'||typeof d.author_name!=='string')throw Error();return NextResponse.json({id,title:d.title.slice(0,120),artist:d.author_name.slice(0,120)},{headers:{'Cache-Control':'public, max-age=300'}})}catch{return NextResponse.json({error:'Track details unavailable.'},{status:502,headers:{'Cache-Control':'no-store'}})}
}
