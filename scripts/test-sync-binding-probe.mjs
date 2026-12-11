import assert from 'node:assert/strict';
import worker from '../android-exploration/sync-hosted-preview/probe/worker.mjs';
const token='d'.repeat(64),url='https://probe.invalid/probe';let calls=0;
const env={PROBE_TOKEN:token,CLOSED_VAULT:{async fetch(req){calls++;assert.equal(req.method,'GET');assert.equal(req.headers.has('x-hub-internal-gateway'),false);return new Response('private server body',{status:403})}}};
const r=(u=url,headers={},method='GET')=>new Request(u,{method,headers});
for(const [req,e] of [[r(),env],[r(url,{authorization:`Bearer ${'e'.repeat(64)}`}),env],[r(url,{authorization:`Bearer ${token}`}),{}],[r(url+'?x=1',{authorization:`Bearer ${token}`}),env],[r(url,{authorization:`Bearer ${token}`},'POST'),env]]){assert.equal((await worker.fetch(req,e)).status,404);assert.equal(calls,0)}
const response=await worker.fetch(r(url,{authorization:`Bearer ${token}`}),env);assert.equal(response.status,200);assert.deepEqual(await response.json(),{serviceBindingResponded:true,closedVaultStatus:403});assert.equal(calls,1);
assert.equal((await worker.fetch(r(url,{authorization:`Bearer ${token}`}),{...env,CLOSED_VAULT:{fetch(){throw Error('backend detail')}}})).status,503);
console.log('PASS: temporary probe defaults closed, accepts only authenticated fixed-path GET, exposes status only');
