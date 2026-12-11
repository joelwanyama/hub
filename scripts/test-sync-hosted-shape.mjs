import assert from 'node:assert/strict';
const origin='http://localhost:3119',url=`${origin}/api/sync-preview/${'a'.repeat(64)}`,auth='e'.repeat(64),invite='c'.repeat(64),secret='d'.repeat(64);
const envelope=JSON.stringify({format:'hub-encrypted-transfer',version:1,cipher:'AES-256-GCM',data:'synthetic-fixture'});
const req=(method,opts={})=>fetch(url,{method,headers:{authorization:`Bearer ${opts.auth||auth}`,'x-hub-sync-invitation':opts.invite||invite,...(opts.internal===false?{}:{'x-hub-internal-gateway':opts.internal||secret}),...(opts.noOrigin?{}:{origin}),...(opts.revision?{'if-match':opts.revision}:{}),...(method==='PUT'?{'content-type':'application/json'}:{})},...(method==='PUT'?{body:JSON.stringify({expectedRevision:opts.expected??null,encrypted:envelope})}:{})});
if(process.argv[2]==='restart'){
 const r=await req('GET');assert.equal(r.status,200);const data=await r.json();assert.equal(data.sequence,2);assert.equal(data.history.length,2);assert.equal(data.encrypted,envelope);assert.equal((await req('DELETE',{revision:data.revision})).status,200);console.log('PASS: closed hosted-shaped service local state survives restart and deletes with CAS');
}else{
 assert.equal((await req('GET',{internal:false})).status,403);assert.equal((await req('GET',{internal:'f'.repeat(64)})).status,403);assert.equal((await req('GET',{invite:'f'.repeat(64)})).status,403);assert.equal((await req('PUT',{noOrigin:true})).status,403);
 {const missing=await req('GET');assert.equal(missing.status,200);assert.deepEqual(await missing.json(),{missing:true})};let response=await req('PUT');assert.equal(response.status,200);const first=await response.json();assert.equal(first.sequence,1);{const hidden=await req('GET',{auth:'f'.repeat(64)});assert.equal(hidden.status,200);assert.deepEqual(await hidden.json(),{missing:true})};
 const updates=await Promise.all(Array.from({length:6},()=>req('PUT',{expected:first.revision})));assert.equal(updates.filter(x=>x.status===200).length,1);assert.equal(updates.filter(x=>x.status===409).length,5);assert.equal((await req('DELETE',{revision:'f'.repeat(32)})).status,409);
 console.log('PASS: hosted-shaped local Worker enforces gateway secret, admission, bearer auth and concurrent CAS');
}
