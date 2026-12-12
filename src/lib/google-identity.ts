import {createCipheriv,createDecipheriv,createHash,randomBytes} from 'node:crypto';
import {validProfile} from './youtube-session';
export type GoogleIdentity={sub:string;name:string;email:string};
export const ACCOUNT_PROFILE='hub-account';
export function identityName(_profile:string){return 'hub_account'}
export function validateIdentity(x:unknown):x is GoogleIdentity{const v=x as GoogleIdentity;return !!v&&typeof v.sub==='string'&&/^[0-9]{1,64}$/.test(v.sub)&&typeof v.name==='string'&&v.name.length<=100&&typeof v.email==='string'&&v.email.length<=254&&v.email.includes('@')}
function key(secret:string){return createHash('sha256').update(`hub-google-identity:${secret}`).digest()}
export function sealIdentity(secret:string,profile:string,identity:GoogleIdentity,now=Date.now()){
 if(!secret||!validProfile(profile)||!validateIdentity(identity))throw Error('Invalid identity');const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(secret),iv);
 const body=Buffer.concat([cipher.update(JSON.stringify({profile,identity,expires:now+86400000}),'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url');
}
export function openIdentity(secret:string,profile:string,encoded:string,now=Date.now()){
 if(!secret||!validProfile(profile)||encoded.length>4000||!/^[A-Za-z0-9_-]+$/.test(encoded))throw Error('Invalid session');const b=Buffer.from(encoded,'base64url');if(b.length<30)throw Error('Invalid session');const cipher=createDecipheriv('aes-256-gcm',key(secret),b.subarray(0,12));cipher.setAuthTag(b.subarray(12,28));const p=JSON.parse(Buffer.concat([cipher.update(b.subarray(28)),cipher.final()]).toString('utf8'));if(p.profile!==profile||!validateIdentity(p.identity)||!Number.isSafeInteger(p.expires)||p.expires<now||p.expires>now+86400000)throw Error('Invalid session');return p.identity as GoogleIdentity;
}
