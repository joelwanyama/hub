import {readFile, mkdir, copyFile, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
const manifest=JSON.parse(await readFile('.next/prerender-manifest.json','utf8'));
const routes={};
for(const [route,info] of Object.entries(manifest.routes)){
 if(route.startsWith('/_') || info.routeType!=='page' || info.initialRevalidateSeconds!==false || !/^\/(?:[a-z0-9-]+\/?)*$/.test(route)) continue;
 const source=route==='/'?'.next/server/app/index.html':`.next/server/app${route}.html`;
 const target=route==='/'?'/_hub_shell/index.html':`/_hub_shell${route}.html`;
 const output=join('.open-next/assets',target);await mkdir(dirname(output),{recursive:true});await copyFile(source,output);routes[route]=target;
}
if(!routes['/'])throw Error('Missing prerendered homepage');
await writeFile('.open-next/hub-shells.json',JSON.stringify(routes));
console.log(`Prepared ${Object.keys(routes).length} public prerendered page shells`);
