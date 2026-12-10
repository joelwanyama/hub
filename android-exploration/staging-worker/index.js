// Isolated, read-only research proxy. No credentials, sessions or writes go to production.
const UPSTREAM = 'https://hub-cloudflare.hub-2d4.workers.dev';
const PACKAGE = 'com.hub.staging';
const FINGERPRINT = '89:F3:49:75:71:7E:BD:D9:8B:18:64:EA:65:7B:1E:72:1C:84:94:DD:36:2F:BC:7A:57:37:DA:98:54:09:5B:93';
export default { async fetch(req, env) {
 const url = new URL(req.url);
 if (url.pathname === '/.well-known/assetlinks.json') return Response.json([{relation:['delegate_permission/common.handle_all_urls'],target:{namespace:'android_app',package_name:PACKAGE,sha256_cert_fingerprints:[FINGERPRINT]}}],{headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
 if (!['GET','HEAD'].includes(req.method) || /^\/api\/(youtube|updates)(\/|$)/.test(url.pathname)) return new Response('Not available on this research staging site.',{status:403,headers:{'cache-control':'no-store'}});
 const dest = new URL(url.pathname+url.search,UPSTREAM);
 const headers = new Headers(req.headers);
 for (const h of ['cookie','authorization','proxy-authorization','x-hub-profile','host','referer','origin']) headers.delete(h);
 const response = await env.HUB.fetch(new Request(dest,{method:req.method,headers,redirect:'manual'}));
 const out = new Headers(response.headers);
 out.delete('set-cookie'); out.set('cache-control','no-store'); out.set('x-hub-staging','read-only');
 const location=out.get('location'); if(location && location.startsWith(UPSTREAM)) out.set('location',url.origin+location.slice(UPSTREAM.length));
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers:out});
}};
