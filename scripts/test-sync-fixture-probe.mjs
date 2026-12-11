import assert from 'node:assert/strict';import worker from '../android-exploration/sync-hosted-preview/fixture/probe.mjs';
let calls=[];const token='f'.repeat(64),env={PROBE_TOKEN:token,FIXTURE_VAULT:{async fetch(r){calls.push(r);return Response.json({revision:'a'.repeat(32),sequence:1,epoch:'b'.repeat(32)})}}};
const req=(action,headers={},method='POST')=>new Request(`https://test.invalid/fixture/${action}`,{method,headers});
for(const r of [req('create'),req('create',{authorization:`Bearer ${token}`},'GET'),req('bad',{authorization:`Bearer ${token}`}),req('update',{authorization:`Bearer ${token}`})]){assert([400,404].includes((await worker.fetch(r,env)).status));assert.equal(calls.length,0)}
const r=await worker.fetch(req('create',{authorization:`Bearer ${token}`}),env);assert.equal(r.status,200);assert.equal((await r.json()).status,200);assert.equal(calls[0].method,'PUT');assert(!JSON.stringify(await calls[0].json()).includes(token));
console.log('PASS: temporary synthetic fixture probe rejects unauthorized/unexpected requests and forwards fixed payload only');
