import assert from 'node:assert/strict';
import {PreviewBudget} from '../android-exploration/sync-hosted-preview/budget.mjs';
const values=new Map(),state={storage:{async transaction(fn){return fn({get:async k=>structuredClone(values.get(k)),put:async(k,v)=>values.set(k,structuredClone(v))})}}};
const budget=new PreviewBudget(state),call=m=>budget.fetch(new Request('https://internal/',{method:'POST',headers:{'x-sync-method':m}}));
const real=Date.now;let time=1_800_000;Date.now=()=>time;
try{
 assert.equal((await call('BAD')).status,404);
 for(let i=0;i<20;i++)assert.equal((await call('PUT')).status,204);
 assert.equal((await call('DELETE')).status,429);
 for(let i=0;i<100;i++)assert.equal((await call('GET')).status,204);
 assert.equal((await call('GET')).status,429);
 time+=60000;assert.equal((await call('DELETE')).status,204);
 const restarted=new PreviewBudget(state);assert.equal((await restarted.fetch(new Request('https://internal/',{method:'POST',headers:{'x-sync-method':'GET'}}))).status,204);assert.equal(values.get('budget').total,2);
}finally{Date.now=real}
console.log('PASS: preview global request/write budgets, rollover and storage continuity');
