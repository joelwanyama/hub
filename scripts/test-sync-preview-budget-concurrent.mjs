import assert from 'node:assert/strict';
const url='http://127.0.0.1:3117/budget';
const request=()=>fetch(url,{method:'POST',headers:{'x-sync-method':'PUT'}}).then(r=>r.status);
const statuses=await Promise.all(Array.from({length:45},request));
assert.equal(statuses.filter(s=>s===204).length,20,JSON.stringify(statuses));
assert.equal(statuses.filter(s=>s===429).length,25,JSON.stringify(statuses));
console.log('PASS: concurrent local SQLite budget admits exactly 20 of 45 writes');
