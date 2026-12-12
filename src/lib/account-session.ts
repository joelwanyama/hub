import {getCloudflareContext} from '@opennextjs/cloudflare';
import {createHash,randomBytes} from 'node:crypto';
import {ACCOUNT_PROFILE,openIdentity,sealIdentity,type GoogleIdentity} from './google-identity';
type Statement={bind:(...values:unknown[])=>Statement;run:()=>Promise<unknown>;first:<T>()=>Promise<T|null>};
type DB={prepare:(query:string)=>Statement;batch:(statements:Statement[])=>Promise<unknown>};
function db():DB {const context=getCloudflareContext();const value=(context.env as unknown as {HUB_ACCOUNTS?:DB}).HUB_ACCOUNTS;if(!value)throw Error('Account store unavailable');return value}
const hash=(value:string)=>createHash('sha256').update(value).digest('base64url');
export const accountId=(sub:string)=>hash(`hub-account:${sub}`);
export async function createAccountSession(secret:string,identity:GoogleIdentity){
 const store=db(),token=randomBytes(32).toString('base64url'),now=Date.now(),id=accountId(identity.sub),encrypted=sealIdentity(secret,ACCOUNT_PROFILE,identity,now);
 await store.batch([store.prepare('INSERT INTO accounts (id,created_at,last_sign_in) VALUES (?,?,?) ON CONFLICT(id) DO UPDATE SET last_sign_in=excluded.last_sign_in').bind(id,now,now),store.prepare('INSERT INTO account_sessions (id,account_id,encrypted_identity,expires_at,created_at) VALUES (?,?,?,?,?)').bind(hash(token),id,encrypted,now+86400000,now),store.prepare('DELETE FROM account_sessions WHERE expires_at<?').bind(now)]);
 return token;
}
export async function readAccountSession(secret:string,token:string){
 if(!/^[A-Za-z0-9_-]{43}$/.test(token))return null;const row=await db().prepare('SELECT account_id,encrypted_identity,expires_at FROM account_sessions WHERE id=?').bind(hash(token)).first<{account_id:string;encrypted_identity:string;expires_at:number}>();if(!row||row.expires_at<=Date.now())return null;
 try{const identity=openIdentity(secret,ACCOUNT_PROFILE,row.encrypted_identity);if(accountId(identity.sub)!==row.account_id)return null;return {accountId:row.account_id,identity}}catch{return null}
}
export async function revokeAccountSession(token:string){if(!/^[A-Za-z0-9_-]{43}$/.test(token))return;await db().prepare('DELETE FROM account_sessions WHERE id=?').bind(hash(token)).run()}
