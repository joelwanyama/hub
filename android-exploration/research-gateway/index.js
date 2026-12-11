// Isolated public read-only UI preview. Never forwards credentials or write requests.
const WEB='https://research-web.invalid';
const DATA='https://hub-cloudflare.hub-2d4.workers.dev';
export default {async fetch(req,env) {
  const url=new URL(req.url);
  if (!['GET','HEAD'].includes(req.method) || /^\/api\/(youtube|updates)(\/|$)/.test(url.pathname))
    return new Response('Not available on this research preview.',{status:403,headers:{'cache-control':'no-store'}});
  // Production's older metadata API does not support the new year parameter.
  // Fail closed instead of presenting unfiltered results as if the filter worked.
  if (url.pathname==='/api/entertainment' && url.searchParams.has('year'))
    return Response.json({error:'This filter is not available in the research preview.'},{status:503,headers:{'cache-control':'no-store'}});
  const api=url.pathname.startsWith('/api/');
  const origin=api?DATA:WEB;
  const headers=new Headers(req.headers);
  for(const name of ['cookie','authorization','proxy-authorization','x-hub-profile','host','referer','origin']) headers.delete(name);
  const response=await (api?env.PRODUCTION_DATA:env.RESEARCH_WEB).fetch(new Request(new URL(url.pathname+url.search,origin),{method:req.method,headers,redirect:'manual'}));
  const out=new Headers(response.headers);
  out.delete('set-cookie');out.set('cache-control','no-store');out.set('x-hub-research','read-only');
  const location=out.get('location');if(location?.startsWith(origin))out.set('location',url.origin+location.slice(origin.length));
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
}};
