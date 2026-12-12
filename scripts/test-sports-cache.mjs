import assert from 'node:assert/strict';
import {refreshSports,serveSports} from '../sports-cache.mjs';
let row=null,updates=0,failRead=false;const sql={bind(body,time){return {run:async()=>{if(!row||time>row.time){row={body,time};updates++}}}},first:async()=>{if(failRead)throw Error('unavailable');return row}};
const env={HUB_SPORTS:{prepare:()=>sql},ASSETS:{fetch:async()=>new Response('{"matches":[{"id":"backup"}]}')}};
const original=globalThis.fetch;const fixture={updatedAt:new Date().toISOString(),matches:[{id:'a',home:'A',away:'B',league:'L',url:'https://www.camel1.tv/',group:'live'}]};
try{
 globalThis.fetch=async()=>Response.json(fixture);let result=await refreshSports(env);assert.equal(result.count,1);assert.equal(updates,1);let res=await serveSports(env);assert.equal(res.headers.get('X-Hub-Sports'),'snapshot');assert.equal((await res.json()).matches[0].id,'a');
 fixture.matches=[];await assert.rejects(()=>refreshSports(env));assert.equal(updates,1);fixture.matches=[{id:'bad'}];await assert.rejects(()=>refreshSports(env));assert.equal(updates,1);
 globalThis.fetch=async()=>new Response('error',{status:500});await assert.rejects(()=>refreshSports(env));assert.equal((await (await serveSports(env)).json()).matches[0].id,'a');
 failRead=true;res=await serveSports(env);assert.equal(res.headers.get('X-Hub-Sports'),'backup');assert.equal((await res.json()).matches[0].id,'backup');console.log('PASS: successful refresh, invalid feed and source failures preserve snapshot; backup works');
}finally{globalThis.fetch=original}
