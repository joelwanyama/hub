/** Only serve build-time public HTML for ordinary document navigations.
 * React Server Components, actions, queries and private requests retain Next's handler. */
export function shellPath(request,routes){
 if(request.method!=='GET'||request.headers.has('authorization')||!request.headers.get('accept')?.includes('text/html'))return null;
 for(const h of ['rsc','next-action','next-router-state-tree','next-router-prefetch','next-router-segment-prefetch','x-prerender-revalidate'])if(request.headers.has(h))return null;
 const url=new URL(request.url);if(url.search)return null;
 return routes[url.pathname]||null;
}
