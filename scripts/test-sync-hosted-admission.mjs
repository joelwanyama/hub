import assert from 'node:assert/strict';
import {admitSyncPreview} from '../android-exploration/sync-hosted-preview/admission.mjs';
const account='a'.repeat(64),other='b'.repeat(64),invite='c'.repeat(64),verifier='d'.repeat(64),origin='https://preview.example';
let calls=[];const env={SYNC_PREVIEW_MODE:'invitation-v1',SYNC_PREVIEW_INVITE:invite,SYNC_PREVIEW_ORIGIN:origin,SYNC_PREVIEW_ACCOUNTS:account,SYNC_PREVIEW_BUDGET:{async fetch(){return new Response(null,{status:204})}},SYNC_PREVIEW_VAULT:{async fetch(r){calls.push(r);return new Response('{"ok":true}',{status:200,headers:{'set-cookie':'leak=x','location':'https://elsewhere.example/'}})}}};
const opts=(changes={})=>({method:'GET',headers:{authorization:`Bearer ${verifier}`,'x-hub-sync-invitation':invite},...changes});
const go=(path=`/api/sync-preview/${account}`,o=opts(),e=env)=>admitSyncPreview(new Request(origin+path,o),e);
assert.equal((await go()).status,200);assert.equal(calls.length,1);assert.equal(calls[0].url,`https://sync-vault.invalid/v1/vault/${account}`);assert.equal(calls[0].headers.get('x-hub-sync-invitation'),null);
const goodWrite=opts({method:'PUT',headers:{authorization:`Bearer ${verifier}`,'x-hub-sync-invitation':invite,origin,'content-type':'application/json',cookie:'private=yes','x-arbitrary':'secret'},body:'{}'});
let response=await go(undefined,goodWrite);assert.equal(response.status,200);assert.equal(response.headers.get('set-cookie'),null);assert.equal(response.headers.get('location'),null);assert.equal(calls.at(-1).headers.get('cookie'),null);assert.equal(calls.at(-1).headers.get('x-arbitrary'),null);assert.equal(await calls.at(-1).text(),'{}');
for(const [path,o,e] of [
 [undefined,opts(),{...env,SYNC_PREVIEW_MODE:''}], [undefined,opts(),{...env,SYNC_PREVIEW_INVITE:''}], [undefined,opts(),{...env,SYNC_PREVIEW_ORIGIN:'https://preview.example/'}], [undefined,opts(),{...env,SYNC_PREVIEW_ACCOUNTS:`${account},${account}`}], [undefined,opts(),{...env,SYNC_PREVIEW_VAULT:null}],
 [`/api/sync-preview/${other}`,opts(),env], [`/api/sync-preview/${account}?x=1`,opts(),env], [`/api/sync-preview/${account}/extra`,opts(),env],
 [undefined,opts({headers:{authorization:`Bearer ${verifier}`,'x-hub-sync-invitation':'f'.repeat(64)}}),env], [undefined,opts({headers:{authorization:'Bearer bad','x-hub-sync-invitation':invite}}),env],
 [undefined,opts({headers:{authorization:`Bearer ${verifier}`,'x-hub-sync-invitation':invite,origin:'https://evil.example'}}),env],
 [undefined,opts({method:'PUT',headers:{authorization:`Bearer ${verifier}`,'x-hub-sync-invitation':invite,'content-type':'application/json'},body:'{}'}),env],
 [undefined,opts({method:'DELETE',headers:{authorization:`Bearer ${verifier}`,'x-hub-sync-invitation':invite,origin}}),env], [undefined,opts({method:'POST'}),env],
 ]) {const before=calls.length;assert.equal((await go(path,o,e)).status,403);assert.equal(calls.length,before)}
assert.equal((await admitSyncPreview(new Request(`https://other.example/api/sync-preview/${account}`,opts()),env)).status,403);
assert.equal((await go(undefined,opts(),{...env,SYNC_PREVIEW_VAULT:{fetch(){throw Error('secret backend detail')}}})).status,503);
assert.equal((await go(undefined,opts(),{...env,SYNC_PREVIEW_BUDGET:{fetch(){throw Error('budget failure')}}})).status,503);
assert.equal((await go(undefined,opts(),{...env,SYNC_PREVIEW_BUDGET:{async fetch(){return new Response(null,{status:429})}}})).status,429);
assert.equal((await go(undefined,opts({method:'DELETE',headers:{authorization:`Bearer ${verifier}`,'x-hub-sync-invitation':invite,origin,'if-match':'e'.repeat(32)}}))).status,200);
console.log('PASS: closed hosted-preview admission, allowlist, invitation, origin, method/header isolation and failure handling');
