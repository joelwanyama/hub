import assert from 'node:assert/strict';
import {shellPath} from '../cloudflare-shell-policy.mjs';
const routes={'/':'/_hub_shell/index.html','/browse/music':'/_hub_shell/browse/music.html'};
const req=(path,headers={},method='GET')=>new Request('https://example.com'+path,{method,headers:{accept:'text/html',...headers}});
assert.equal(shellPath(req('/'),routes),routes['/']);
assert.equal(shellPath(req('/browse/music'),routes),routes['/browse/music']);
for(const r of [req('/?x=1'),req('/',{rsc:'1'}),req('/',{'next-action':'x'}),req('/',{'next-router-prefetch':'1'}),req('/',{authorization:'Bearer x'}),req('/',{},'POST'),req('/api/sports')])assert.equal(shellPath(r,routes),null);
console.log('PASS: only public prerendered document navigation uses static shell');
