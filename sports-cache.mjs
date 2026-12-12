const SOURCE='https://hub-chi-dusky.vercel.app/api/sports';
const MAX_BYTES=256*1024;
export async function refreshSports(env){
 const response=await fetch(SOURCE,{headers:{'Accept':'application/json'},signal:AbortSignal.timeout(20000)});
 if(!response.ok)throw Error(`Sports source status ${response.status}`);
 const body=await response.text();if(body.length>MAX_BYTES)throw Error('Sports feed too large');
 const data=JSON.parse(body),time=Date.parse(data.updatedAt),now=Date.now();
 if(!Number.isFinite(time)||time>now+60000||now-time>180000||!Array.isArray(data.matches)||data.matches.length<1||data.matches.length>1000)throw Error('Sports feed invalid or stale');
 if(!data.matches.every(m=>m&&typeof m.id==='string'&&typeof m.home==='string'&&typeof m.away==='string'&&typeof m.league==='string'&&typeof m.url==='string'&&(m.group==='live'||m.group==='upcoming')))throw Error('Sports feed contains invalid matches');
 await env.HUB_SPORTS.prepare('INSERT INTO sports_snapshot (id, body, updated_ms) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET body=excluded.body, updated_ms=excluded.updated_ms WHERE excluded.updated_ms > sports_snapshot.updated_ms').bind(body,time).run();
 return {updatedAt:data.updatedAt,count:data.matches.length};
}
async function refreshIfStale(env){
 const now=Date.now();
 const lease=await env.HUB_SPORTS.prepare('UPDATE sports_snapshot SET lease_until=? WHERE id=1 AND updated_ms<? AND lease_until<?').bind(now+55000,now-70000,now).run();
 if(lease.meta?.changes)await refreshSports(env);
}
export async function serveSports(env,ctx){
 try{
  const row=await env.HUB_SPORTS.prepare('SELECT body, updated_ms FROM sports_snapshot WHERE id=1').first();
  if(row&&typeof row.body==='string'){if(ctx&&Date.now()-Number(row.updated_ms)>70000)ctx.waitUntil(refreshIfStale(env).catch(e=>console.error('Sports background refresh failed',String(e))));return new Response(row.body,{headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'public, max-age=15, stale-while-revalidate=45','X-Hub-Sports':'snapshot'}});}
 }catch(e){console.error('sports snapshot read failed',String(e))}
 try{
  const backup=await env.ASSETS.fetch('https://hub-cloudflare.hub-2d4.workers.dev/_sports/fallback.json');
  if(backup.ok){const headers=new Headers(backup.headers);headers.set('Content-Type','application/json; charset=utf-8');headers.set('Cache-Control','no-store');headers.set('X-Hub-Sports','backup');return new Response(backup.body,{headers})}
 }catch(e){console.error('sports backup read failed',String(e))}
 return Response.json({matches:[],error:'Sports listings are temporarily unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}});
}
