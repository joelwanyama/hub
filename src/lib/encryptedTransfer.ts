"use client";
import {exportTitles,importTitles,parseTitles} from '@/lib/titleTransfer';
import {exportCollectionTransfer,importCollectionTransfer,parseCollectionTransfer} from '@/lib/collectionTransfer';
import {readWatchPlan,mergeWatchPlan,setWatchPlan,canPlan,type PlanMap,type PlanStatus} from '@/lib/watchPlan';
import {readSavedListForEdit} from '@/lib/myList';
import {getCustomLists} from '@/lib/customLists';
import {readEpisodeSelectionForEdit,saveEpisodeSelection,type EpisodeSelection} from '@/lib/episodeSelection';

// An encrypted, partial *manual* transfer. No stream URLs, accounts, profile IDs, history or positions; allowlisted TMDB poster URLs may be included.
type Common={format:'hub-portable-library';titles:ReturnType<typeof parseTitles>;collections:ReturnType<typeof parseCollectionTransfer>;labels:PlanMap};
export type Bundle=(Common&{version:1})|(Common&{version:2;episodes:Record<string,EpisodeSelection>});
const episodeId=/^tmdb-(?:tv|anime)-[1-9]\d{0,9}$/;
type Envelope={format:'hub-encrypted-transfer';version:1;kdf:'PBKDF2-SHA256';iterations:310000;cipher:'AES-256-GCM';salt:string;iv:string;data:string};
const iterations=310000,maxFile=1_500_000,aad=new TextEncoder().encode('hub-encrypted-transfer-v1');
const bytesToBase64=(data:Uint8Array)=>{let s='';for(let i=0;i<data.length;i+=8192)s+=String.fromCharCode(...data.subarray(i,i+8192));return btoa(s)};
function base64ToBytes(s:unknown,max:number){if(typeof s!=='string'||s.length>Math.ceil(max/3)*4||s.length%4!==0||!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(s))throw Error('Invalid encrypted transfer file.');try{return Uint8Array.from(atob(s),x=>x.charCodeAt(0))}catch{throw Error('Invalid encrypted transfer file.')}}
async function derive(password:string,salt:Uint8Array){if(!globalThis.crypto?.subtle)throw Error('Encryption is not available in this browser.');const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt as BufferSource,iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
export function parseBundle(value:unknown):Bundle{
 if(!value||typeof value!=='object')throw Error('Invalid transfer content.');const v=value as Record<string,unknown>;
 if(v.format!=='hub-portable-library'||(v.version!==1&&v.version!==2))throw Error('Unsupported transfer content.');
 if(v.version===1&&Object.prototype.hasOwnProperty.call(v,'episodes'))throw Error('Unsupported transfer content.');
 const titles=parseTitles(JSON.stringify(v.titles)),collections=parseCollectionTransfer(JSON.stringify(v.collections)),ids=new Set(titles.titles.map(x=>x.id));
 if(!v.labels||typeof v.labels!=='object'||Array.isArray(v.labels))throw Error('Invalid transfer labels.');const entries=Object.entries(v.labels);if(entries.length>1000||entries.some(([id,status])=>!canPlan(id)||!ids.has(id)||typeof status!=='string'||!['want','watching','finished'].includes(status)))throw Error('Invalid transfer labels.');
 if(collections.collections.some(c=>c.items.some(id=>!ids.has(id))))throw Error('Collection references a title outside the transfer.');
 const common={format:'hub-portable-library' as const,titles,collections,labels:Object.fromEntries(entries) as PlanMap};
 if(v.version===1)return {...common,version:1};
 if(!v.episodes||typeof v.episodes!=='object'||Array.isArray(v.episodes))throw Error('Invalid episode selections.');
 const selections=Object.entries(v.episodes);if(selections.length>1000)throw Error('Too many episode selections.');
 const episodes:Record<string,EpisodeSelection>={};
 for(const [id,value] of selections){if(!episodeId.test(id)||!ids.has(id)||!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid episode selections.');const e=value as Record<string,unknown>;if(Object.keys(e).length!==2||!Number.isInteger(e.season)||Number(e.season)<1||Number(e.season)>999||!Number.isInteger(e.episode)||Number(e.episode)<1||Number(e.episode)>10000)throw Error('Invalid episode selections.');episodes[id]={season:Number(e.season),episode:Number(e.episode)}}
 return {...common,version:2,episodes};
}
export function makeBundle(profile:string){
 const titles=exportTitles(profile),collections=exportCollectionTransfer(profile),plan=readWatchPlan(profile),ids=new Set(titles.data.titles.map(t=>t.id));let omittedReferences=collections.skipped;
 const included=collections.data.collections.map(c=>({name:c.name,items:c.items.filter(id=>{if(ids.has(id))return true;omittedReferences++;return false})}));const entries=Object.entries(plan),labels=Object.fromEntries(entries.filter(([id])=>ids.has(id)));
 const bundle=parseBundle({format:'hub-portable-library',version:1,titles:titles.data,collections:{format:'hub-collections',version:1,collections:included},labels});
 return {bundle,skippedTitles:titles.skipped,skippedReferences:omittedReferences,skippedLabels:entries.length-Object.keys(labels).length};
}
/** Version 2 includes only valid selections for supported titles in the exported library. */
export function makeBundleWithEpisodes(profile:string){
 const result=makeBundle(profile),episodes:Record<string,EpisodeSelection>={};
 for(const title of result.bundle.titles.titles)if(episodeId.test(title.id)){const selection=readEpisodeSelectionForEdit(profile,title.id);if(selection)episodes[title.id]=selection}
 const bundle=parseBundle({...result.bundle,version:2,episodes});return {...result,bundle};
}
/** A read-only preview; values can change before confirmation. */
export function previewEpisodeImport(profile:string,bundle:Bundle){
 const incoming=bundle.version===2?bundle.episodes:{},conflicts:{id:string;title:string;local:EpisodeSelection;incoming:EpisodeSelection}[]=[];let missing=0,matching=0;
 for(const [id,episode] of Object.entries(incoming)){const existing=readEpisodeSelectionForEdit(profile,id);if(!existing)missing++;else if(existing.season===episode.season&&existing.episode===episode.episode)matching++;else conflicts.push({id,title:bundle.titles.titles.find(x=>x.id===id)?.title||id,local:existing,incoming:episode})}
 return {total:Object.keys(incoming).length,missing,matching,conflicts};
}
export function previewLabelImport(profile:string,bundle:Bundle){
 const plan=readWatchPlan(profile),conflicts:{id:string;title:string;local:PlanStatus;incoming:PlanStatus}[]=[];let missing=0,matching=0;
 for(const [id,incoming] of Object.entries(bundle.labels)){const local=plan[id];if(!local)missing++;else if(local===incoming)matching++;else conflicts.push({id,title:bundle.titles.titles.find(x=>x.id===id)?.title||id,local,incoming})}return {total:Object.keys(bundle.labels).length,missing,matching,conflicts};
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
export type EpisodeOverride={id:string;expected:EpisodeSelection};
const sameEpisode=(a:EpisodeSelection|null|undefined,b:EpisodeSelection|null|undefined)=>!!a&&!!b&&a.season===b.season&&a.episode===b.episode;
/** Stale preview guard: selected replacements require the original reviewed local value. */
function checkOverrides(profile:string,valid:Bundle,overrides:EpisodeOverride[]){
 if(!Array.isArray(overrides)||overrides.length>1000)throw Error('Invalid conflict choices.');
 const chosen=new Map<string,EpisodeSelection>();
 for(const row of overrides){if(!row||typeof row.id!=='string'||chosen.has(row.id)||valid.version!==2||!Object.prototype.hasOwnProperty.call(valid.episodes,row.id)||!row.expected||!Number.isInteger(row.expected.season)||row.expected.season<1||row.expected.season>999||!Number.isInteger(row.expected.episode)||row.expected.episode<1||row.expected.episode>10000)throw Error('Invalid conflict choices.');
  const incoming=valid.episodes[row.id],current=readEpisodeSelectionForEdit(profile,row.id);if(!sameEpisode(current,row.expected)&&!sameEpisode(current,incoming))throw Error('An episode selection changed since review. Refresh the review before importing. No import stage was started.');chosen.set(row.id,{season:row.expected.season,episode:row.expected.episode});
 }
 return chosen;
}
export type LabelOverride={id:string;expected:PlanStatus};
function checkLabelOverrides(profile:string,valid:Bundle,overrides:LabelOverride[],started=false){
 if(!Array.isArray(overrides)||overrides.length>1000)throw Error('Invalid label conflict choices.');const chosen=new Map<string,PlanStatus>(),plan=readWatchPlan(profile);
 for(const row of overrides){if(!row||typeof row.id!=='string'||chosen.has(row.id)||!Object.prototype.hasOwnProperty.call(valid.labels,row.id)||!['want','watching','finished'].includes(row.expected))throw Error('Invalid label conflict choices.');const current=plan[row.id];if(current!==row.expected&&current!==valid.labels[row.id])throw Error(started?'A watch label changed since review. Refresh the review before retrying.':'A watch label changed since review. Refresh the review before importing. No import stage was started.');chosen.set(row.id,row.expected)}return chosen;
}
/** Stages and individual choices are not atomic across tabs; default is always to keep local. */
export function importBundle(profile:string,bundle:Bundle,overrides:EpisodeOverride[]=[],labelOverrides:LabelOverride[]=[]){
 const valid=parseBundle(bundle);readSavedListForEdit(profile);getCustomLists(profile);readWatchPlan(profile);previewEpisodeImport(profile,valid);const chosen=checkOverrides(profile,valid,overrides),chosenLabels=checkLabelOverrides(profile,valid,labelOverrides);
 let completed=0;const total=valid.version===2?4:3;
 try{const titles=importTitles(profile,valid.titles);completed=1;const collections=importCollectionTransfer(profile,valid.collections);completed=2;checkLabelOverrides(profile,valid,labelOverrides,true);const labels={...mergeWatchPlan(profile,valid.labels),replaced:0};for(const [id,expected] of chosenLabels){const current=readWatchPlan(profile)[id],incoming=valid.labels[id];if(current===incoming)continue;if(current!==expected)throw Error('A watch label changed since review. Refresh the review before retrying.');const update=setWatchPlan(profile,[id],incoming);if(update.skipped)throw Error('A title is no longer saved; refresh the review.');labels.replaced+=update.changed}completed=3;
  let episodes={added:0,existing:0,missing:0,replaced:0};
  if(valid.version===2){const savedIds=new Set(readSavedListForEdit(profile).map(x=>x.id));for(const [id,selection] of Object.entries(valid.episodes)){if(!savedIds.has(id)){episodes.missing++;continue}const current=readEpisodeSelectionForEdit(profile,id),expected=chosen.get(id);if(expected){if(sameEpisode(current,selection)){episodes.existing++;continue}if(!sameEpisode(current,expected))throw Error('An episode selection changed since review. Refresh the review before retrying.');saveEpisodeSelection(profile,id,selection);episodes.replaced++;continue}if(current){episodes.existing++;continue}saveEpisodeSelection(profile,id,selection);episodes.added++}completed=4}
  return {titles,collections,labels,episodes};
 }catch(e){const reason=e instanceof Error?e.message:'Storage error.';throw Error(`Import stopped after ${completed} of ${total} stages. ${completed?'Earlier stages may already have changed this profile.':'No import stage completed.'} ${completed===2?'Some watch labels may already have changed. ':''}${valid.version===2&&completed===3?'Some episode selections may already have been added. Selected replacements may also have been applied. ':''}You can retry this file; unselected existing entries are kept. ${reason}`)}
}

/** Lab-only opaque content encryption for a separately validated sync protocol.
 * Existing transfer readers still reject unknown plaintext formats. */
export async function encryptLabContent(content:unknown,password:string){
 if(password.length<12||password.length>1024)throw Error('Invalid lab key.');const plain=JSON.stringify(content);if(!plain||plain.length>1_000_000)throw Error('Lab content is too large.');const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),key=await derive(password,salt);const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},key,new TextEncoder().encode(plain));const out:Envelope={format:'hub-encrypted-transfer',version:1,kdf:'PBKDF2-SHA256',iterations,cipher:'AES-256-GCM',salt:bytesToBase64(salt),iv:bytesToBase64(iv),data:bytesToBase64(new Uint8Array(encrypted))};const text=JSON.stringify(out);if(text.length>maxFile)throw Error('Encrypted lab content is too large.');return text;
}
export async function decryptLabContent(text:string,password:string):Promise<unknown>{
 if(text.length>maxFile||password.length>1024)throw Error('File or passphrase is too large.');let v:unknown;try{v=JSON.parse(text)}catch{throw Error('Invalid encrypted transfer file.')}if(!v||typeof v!=='object')throw Error('Invalid encrypted transfer file.');const x=v as Record<string,unknown>;if(x.format!=='hub-encrypted-transfer'||x.version!==1||x.kdf!=='PBKDF2-SHA256'||x.iterations!==iterations||x.cipher!=='AES-256-GCM')throw Error('Unsupported encrypted transfer file.');const salt=base64ToBytes(x.salt,16),iv=base64ToBytes(x.iv,12),data=base64ToBytes(x.data,1_100_000);if(salt.length!==16||iv.length!==12||data.length<16)throw Error('Invalid encrypted transfer file.');const key=await derive(password,salt);let plain:ArrayBuffer;try{plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:iv as BufferSource,additionalData:aad,tagLength:128},key,data as BufferSource)}catch{throw Error('Could not unlock lab data.')}try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(plain))}catch{throw Error('Invalid lab content.')}
}
