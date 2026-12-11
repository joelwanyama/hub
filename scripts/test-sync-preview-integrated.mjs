import assert from 'node:assert/strict';
const origin='http://localhost:3118',account='a'.repeat(64),invite='c'.repeat(64),auth='d'.repeat(64),url=`${origin}/api/sync-preview/${account}`;
const encrypted=JSON.stringify({format:'hub-encrypted-transfer',version:1,cipher:'AES-256-GCM',data:'fixture-not-real-data'});
const call=(method,{token=auth,invitation=invite,path=url,revision,expectedRevision,originHeader=origin,body}={})=>fetch(path,{method,headers:{authorization:`Bearer ${token}`,'x-hub-sync-invitation':invitation,...(originHeader?{origin:originHeader}:{}),...(method==='PUT'?{'content-type':'application/json'}:{}),...(revision?{'if-match':revision}:{})},...(method==='PUT'?{body:body??JSON.stringify({expectedRevision,encrypted})}:{})});
if(process.argv[2]==='verify-restart'){
 const get=await call('GET');assert.equal(get.status,200);const v=await get.json();assert.equal(v.sequence,2);assert.equal(v.history.length,2);assert.equal(v.encrypted,encrypted);assert.equal((await call('DELETE',{revision:v.revision})).status,200);{const missing=await call('GET');assert.equal(missing.status,200);assert.deepEqual(await missing.json(),{missing:true})};console.log('PASS: admitted vault persists encrypted value and history across SQLite Worker restart; revision-checked delete');
}else{
 assert.equal((await call('GET',{invitation:'e'.repeat(64)})).status,403);
 assert.equal((await call('PUT',{expectedRevision:null,originHeader:'http://evil.example'})).status,403);
 assert.equal((await call('PUT',{path:`${origin}/api/sync-preview/${'b'.repeat(64)}`,expectedRevision:null})).status,403);
 {const missing=await call('GET');assert.equal(missing.status,200);assert.deepEqual(await missing.json(),{missing:true})};
 let create=await call('PUT',{expectedRevision:null});assert.equal(create.status,200);let receipt=await create.json();assert.equal(receipt.sequence,1);
 {const hidden=await call('GET',{token:'f'.repeat(64)});assert.equal(hidden.status,200);assert.deepEqual(await hidden.json(),{missing:true})};
 assert.equal((await call('PUT',{expectedRevision:null})).status,409);
 assert.equal((await call('PUT',{body:'{"expectedRevision":null,"encrypted":"plaintext"}'})).status,400);
 const attempts=await Promise.all(Array.from({length:8},()=>call('PUT',{expectedRevision:receipt.revision})));
 assert.equal(attempts.filter(r=>r.status===200).length,1);assert.equal(attempts.filter(r=>r.status===409).length,7);
 const updated=await (await call('GET')).json();assert.equal(updated.sequence,2);assert.equal(updated.history.length,2);assert.equal(updated.encrypted,encrypted);
 assert.equal((await call('DELETE',{revision:'f'.repeat(32)})).status,409);
 console.log('PASS: local admitted SQLite vault create, authentication, isolation, encrypted format, concurrent CAS and history');
}
