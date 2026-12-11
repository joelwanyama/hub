"use client";
import {exportTitles,importTitles,parseTitles} from '@/lib/titleTransfer';
import {exportCollectionTransfer,importCollectionTransfer,parseCollectionTransfer} from '@/lib/collectionTransfer';
import {readWatchPlan,mergeWatchPlan,canPlan,type PlanMap} from '@/lib/watchPlan';
import {readSavedListForEdit} from '@/lib/myList';
import {getCustomLists} from '@/lib/customLists';

// An encrypted, partial *manual* transfer. No stream URLs, accounts, profile IDs, history or positions; allowlisted TMDB poster URLs may be included.
export type Bundle={format:'hub-portable-library';version:1;titles:ReturnType<typeof parseTitles>;collections:ReturnType<typeof parseCollectionTransfer>;labels:PlanMap};
type Envelope={format:'hub-encrypted-transfer';version:1;kdf:'PBKDF2-SHA256';iterations:310000;cipher:'AES-256-GCM';salt:string;iv:string;data:string};
const iterations=310000,maxFile=1_500_000,aad=new TextEncoder().encode('hub-encrypted-transfer-v1');
const bytesToBase64=(data:Uint8Array)=>{let s='';for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(s)};
function base64ToBytes(s:unknown,max:number){if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||s.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s))throw Error('Invalid encrypted transfer file.');try{return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}catch{throw Error('Invalid encrypted transfer file.')}}
async function derive(password:string,salt:Uint8Array){if(!globalThis.crypto?.subtle)throw Error('Encryption is not available in this browser.');const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt as BufferSource,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export function parseBundle(value:unknown):Bundle{
 if(!value||typeof value!=='object')throw Error('Invalid transfer content.');const v=value as Record<string,unknown>;
 if(v.format!=='hub-portable-library'||v.version!==1)throw Error('Unsupported transfer content.');
 const titles=parseTitles(JSON.stringify(v.titles)),collections=parseCollectionTransfer(JSON.stringify(v.collections)),ids=new Set(titles.titles.map(x=>x.id));
 if(!v.labels||typeof v.labels!=='object'||Array.isArray(v.labels))throw Error('Invalid transfer labels.');const entries=Object.entries(v.labels);if(entries.length>1000||entries.some(([id,status])=>!canPlan(id)||!ids.has(id)||typeof status!=='string'||!['want','watching','finished'].includes(status)))throw Error('Invalid transfer labels.');
 if(collections.collections.some(c=>c.items.some(id=>!ids.has(id))))throw Error('Collection references a title outside the transfer.');
 return {format:'hub-portable-library',version:1,titles,collections,labels:Object.fromEntries(entries) as PlanMap};
}
export function makeBundle(profile:string){
 const titles=exportTitles(profile),collections=exportCollectionTransfer(profile),plan=readWatchPlan(profile),ids=new Set(titles.data.titles.map(t=>t.id));let omittedReferences=collections.skipped;
 const included=collections.data.collections.map(c=>({name:c.name,items:c.items.filter(id=>{if(ids.has(id))return true;omittedReferences++;return false})}));const entries=Object.entries(plan),labels=Object.fromEntries(entries.filter(([id])=>ids.has(id)));
 const bundle=parseBundle({format:'hub-portable-library',version:1,titles:titles.data,collections:{format:'hub-collections',version:1,collections:included},labels});
 return {bundle,skippedTitles:titles.skipped,skippedReferences:omittedReferences,skippedLabels:entries.length-Object.keys(labels).length};
}
export async function encryptBundle(bundle:Bundle,password:string){
 if(password.length<12||password.length>1024)throw Error('Use a passphrase of 12 to 1024 characters.');const valid=parseBundle(bundle),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(password,salt);const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,new TextEncoder().encode(JSON.stringify(valid)));
 const out:Envelope={format:'hub-encrypted-transfer',version:1,kdf:'PBKDF2-SHA256',iterations,cipher:'AES-256-GCM',salt:bytesToBase64(salt),iv:bytesToBase64(iv),data:bytesToBase64(new Uint8Array(encrypted))};const text=JSON.stringify(out);if(text.length>maxFile)throw Error('Encrypted transfer is too large.');return text;
}
export async function decryptBundle(text:string,password:string){
 if(text.length>maxFile||password.length>1024)throw Error('File or passphrase is too large.');let v:unknown;try{v=JSON.parse(text)}catch{throw Error('Invalid encrypted transfer file.')};if(!v||typeof v!=='object')throw Error('Invalid encrypted transfer file.');const x=v as Record<string,unknown>;
 if(x.format!=='hub-encrypted-transfer'||x.version!==1||x.kdf!=='PBKDF2-SHA256'||x.iterations!==iterations||x.cipher!=='AES-256-GCM')throw Error('Unsupported encrypted transfer file.');const salt=base64ToBytes(x.salt,16),iv=base64ToBytes(x.iv,12),data=base64ToBytes(x.data,1_100_000);if(salt.length!==16||iv.length!==12||data.length<16)throw Error('Invalid encrypted transfer file.');
 const key=await derive(password,salt);let plain:ArrayBuffer;try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:iv as BufferSource,additionalData:aad,tagLength:128},key,data as BufferSource)}catch{throw Error('Could not unlock the file. Check the passphrase and file.')}
 let decoded:unknown;try{decoded=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain))}catch{throw Error('Invalid transfer content.')};return parseBundle(decoded);
}
/** Preflight validates existing storage, but the three writes are deliberately not claimed atomic. */
export function importBundle(profile:string,bundle:Bundle){
 const valid=parseBundle(bundle);readSavedListForEdit(profile);getCustomLists(profile);readWatchPlan(profile);
 let completed=0;
 try{const titles=importTitles(profile,valid.titles);completed=1;const collections=importCollectionTransfer(profile,valid.collections);completed=2;const labels=mergeWatchPlan(profile,valid.labels);completed=3;return {titles,collections,labels}}
 catch(e){const reason=e instanceof Error?e.message:'Storage error.';throw Error(`Import stopped after ${completed} of 3 stages. ${completed?'Earlier stages may already have changed this profile. You can retry this file; existing entries are kept.':'No import stage completed.'} ${reason}`)}
}
