const assert=require('node:assert/strict');const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),cp=require('node:child_process');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'hub-collections-'));
try{cp.execFileSync(process.execPath,[require.resolve('typescript/bin/tsc'),'src/lib/syncCollectionModel.ts','--target','es2020','--module','commonjs','--skipLibCheck','--outDir',dir],{stdio:'pipe'});const {compareCollections:merge}=require(path.join(dir,'syncCollectionModel.js'));
 const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',x='tmdb-movie-1',y='tmdb-tv-2',z='tmdb-anime-3';const c=(id,name,items)=>({id,name,items});
 const base=[c(a,'Films',[x,y])];
 assert.deepEqual(merge(base,[c(a,'Renamed',[x,y])],base).snapshot,[c(a,'Renamed',[x,y])]);
 assert.deepEqual(merge(base,[],base).snapshot,[]);
 assert.deepEqual(merge(base,[c(a,'Films',[x])],[c(a,'Films',[x,y,z])]).snapshot,[c(a,'Films',[z,x])]);
 let m=merge(base,[],[c(a,'Edited',[x,y])]);assert.equal(m.snapshot,null);assert.equal(m.unresolved[0].kind,'delete-edit');assert.deepEqual(merge(base,[],[c(a,'Edited',[x,y])],[{key:m.unresolved[0].key,choice:'remote'}]).snapshot,[c(a,'Edited',[x,y])]);
 m=merge(base,[c(a,'One',[x])],[c(a,'Two',[x,y,z])]);assert.equal(m.unresolved[0].kind,'name');assert.deepEqual(merge(base,[c(a,'One',[x])],[c(a,'Two',[x,y,z])],[{key:m.unresolved[0].key,choice:'remote'}]).snapshot,[c(a,'Two',[z,x])]);
 m=merge([],[c(a,'First',[x])],[c(a,'Second',[y])]);assert.equal(m.unresolved[0].kind,'identity-collision');assert.throws(()=>merge(base,base,base,[{key:'name:'+a,choice:'remote'}]),/stale/);
 assert.throws(()=>merge([], [c(a,'Shared',[])],[c(b,'shared',[])]),/Duplicate/);assert.throws(()=>merge([],[c(a,'bad',[x,x])],[]),/Invalid/);assert.throws(()=>merge([],[c(a,'good',['tmdb-movie-0'])],[]),/Invalid/);
 // Exhaustive membership subsets: merging is symmetric, idempotent, and preserves one-sided edits.
 const universe=[x,y,z];for(let ib=0;ib<8;ib++)for(let il=0;il<8;il++)for(let ir=0;ir<8;ir++){
  const subset=n=>universe.filter((_,i)=>n&(1<<i));const bb=[c(a,'Films',subset(ib))],ll=[c(a,'Films',subset(il))],rr=[c(a,'Films',subset(ir))];
  const merged=merge(bb,ll,rr).snapshot;assert.deepEqual(merged,merge(bb,rr,ll).snapshot);assert.deepEqual(merge(bb,merged,merged).snapshot,merged);
  for(const item of universe){const bv=bb[0].items.includes(item),lv=ll[0].items.includes(item),rv=rr[0].items.includes(item);assert.equal(merged[0].items.includes(item),lv===rv?lv:lv===bv?rv:lv)}
 }
 const many=Array.from({length:20},(_,i)=>c(`00000000-0000-4000-8000-${String(i).padStart(12,'0')}`,`C${i}`,[]));assert.throws(()=>merge([],many,[c(b,'extra',[])]),/Invalid/);
 console.log('PASS: stable collection identities, renames, deletions, independent membership edits, explicit conflicts and invalid inputs');
}finally{fs.rmSync(dir,{recursive:true,force:true})}
