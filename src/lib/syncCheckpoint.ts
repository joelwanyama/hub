"use client";
import {decryptBundle} from '@/lib/encryptedTransfer';
import type {Receipt,SyncCredentials} from '@/lib/syncLab';

// Only ciphertext, derived account route, authenticated server metadata and MAC are persisted.
const key=(profile:string)=>`hub_sync_checkpoint_v1_${profile}`;
export type Checkpoint=Receipt&{account:string;encrypted:string;mac:string};
const hex=(x:unknown,n:number):x is string=>typeof x==='string'&&new RegExp(`^[0-9a-f]{${n}}$`).test(x);
function check(value:unknown):Checkpoint{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('The local sync checkpoint is invalid.');const x=value as Record<string,unknown>;if(!hex(x.account,64)||!hex(x.revision,32)||!hex(x.epoch,32)||!Number.isSafeInteger(x.sequence)||Number(x.sequence)<1||typeof x.encrypted!=='string'||x.encrypted.length>1_500_000||!hex(x.mac,64))throw Error('The local sync checkpoint is invalid.');return {account:x.account,revision:x.revision,epoch:x.epoch,sequence:Number(x.sequence),encrypted:x.encrypted,mac:x.mac}}
const message=(x:Omit<Checkpoint,'mac'>)=>new TextEncoder().encode(JSON.stringify(['hub-sync-checkpoint-v1',x.account,x.revision,x.epoch,x.sequence,x.encrypted]));
async function macKey(c:SyncCredentials){if(!/^[A-Za-z0-9_-]{43}$/.test(c.recoveryKey))throw Error('Invalid recovery key.');const bytes=Uint8Array.from(atob(c.recoveryKey.replace(/-/g,'+').replace(/_/g,'/')+'='),ch=>ch.charCodeAt(0));if(bytes.length!==32)throw Error('Invalid recovery key.');return crypto.subtle.importKey('raw',bytes,{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
const toHex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export async function saveCheckpoint(profile:string,c:SyncCredentials,receipt:Receipt,encrypted:string,valid?:()=>boolean){const body={account:c.account,revision:receipt.revision,epoch:receipt.epoch,sequence:receipt.sequence,encrypted};const mac=toHex(await crypto.subtle.sign('HMAC',await macKey(c),message(body)));if(valid&&!valid())throw Error('Profile or key changed.');localStorage.setItem(key(profile),JSON.stringify(check({...body,mac})))}
export function clearCheckpoint(profile:string){localStorage.removeItem(key(profile))}
export function readCheckpoint(profile:string,c:SyncCredentials){const raw=localStorage.getItem(key(profile));if(raw===null)throw Error('No checkpoint on this device. Upload or merge successfully first.');if(raw.length>1_600_000)throw Error('The local sync checkpoint is invalid.');let parsed:unknown;try{parsed=JSON.parse(raw)}catch{throw Error('The local sync checkpoint is invalid.')}const record=check(parsed);if(record.account!==c.account)throw Error('The checkpoint belongs to a different sync key.');return record}
export async function authenticateCheckpoint(profile:string,c:SyncCredentials){const record=readCheckpoint(profile,c),mac=Uint8Array.from(record.mac.match(/../g)!,x=>parseInt(x,16));if(!await crypto.subtle.verify('HMAC',await macKey(c),mac,message(record)))throw Error('The local sync checkpoint failed authentication.');return record}
export async function loadCheckpoint(profile:string,c:SyncCredentials){const record=await authenticateCheckpoint(profile,c);const bundle=await decryptBundle(record.encrypted,c.recoveryKey);return {record,bundle}}
