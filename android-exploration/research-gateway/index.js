// Isolated public read-only UI preview. Never forwards credentials or write requests.
const WEB='https://research-web.invalid';
const DATA='https://hub-cloudflare.hub-2d4.workers.dev';
export default {async fetch(req,env) {
  const url=new URL(req.url);
  if (!['GET','HEAD'].includes(req.method) || /^\/api\/(youtube|updates)(\/|$)/.test(url.pathname))
    return new Response('Not available on this research preview.',{status:403,headers:{'cache-control':'no-store'}});
  // This identity belongs only to the new research-preview APK and origin.
  if (url.pathname === '/.well-known/assetlinks.json') {
    const statements = [{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:'com.hub.researchpreview',sha256_cert_fingerprints:['94:A5:28:93:D3:30:15:2B:46:D1:70:99:79:4B:43:7A:FE:4B:2A:F9:BF:C7:9A:CB:7F:DE:ED:1F:9F:77:06:19']}}];
    return Response.json(statements,{headers:{'cache-control':'no-store','x-content-type-options':'nosniff','x-hub-research':'read-only'}});
  }
  // New metadata filters and title search use the isolated research backend.
  const researchYear=url.pathname==='/api/entertainment' && (url.searchParams.has('year') || url.searchParams.has('query') || url.searchParams.has('origin') || url.searchParams.has('originalLanguage') || url.searchParams.has('page'));
  const researchTitle=/^\/api\/title\//.test(url.pathname);
  const productionApi=url.pathname.startsWith('/api/') && !researchYear && !researchTitle;
  const origin=productionApi?DATA:WEB;
  const headers=new Headers(req.headers);
  for(const name of ['cookie','authorization','proxy-authorization','x-hub-profile','host','referer','origin']) headers.delete(name);
  const response=await (productionApi?env.PRODUCTION_DATA:env.RESEARCH_WEB).fetch(new Request(new URL(url.pathname+url.search,origin),{method:req.method,headers,redirect:'manual'}));
  const out=new Headers(response.headers);
  out.delete('set-cookie');out.set('cache-control','no-store');out.set('x-hub-research','read-only');
  const location=out.get('location');if(location?.startsWith(origin))out.set('location',url.origin+location.slice(origin.length));
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
}};
