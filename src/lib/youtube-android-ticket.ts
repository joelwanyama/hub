import {createCipheriv,createDecipheriv,createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {validProfile} from './youtube-session';
const format=/^[A-Za-z0-9_-]{43}$/;
function key(secret:string){return createHash('sha256').update(`hub-youtube-android-ticket:${secret}`).digest()}
export function validChallenge(s:string){return format.test(s)}
export function issueAndroidTicket(secret:string,profile:string,token:string,challenge:string,now=Date.now()){
 if(!secret||!validProfile(profile)||!validChallenge(challenge)||typeof token!=='string'||token.length<1||token.length>4096)throw Error('Invalid ticket input');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(secret),iv);
 const body=Buffer.concat([cipher.update(JSON.stringify({profile,token,challenge,expires:now+120000}),'utf8'),cipher.final()]);
 return Buffer.concat([iv,cipher.getAuthTag(),body]).toString('base64url');
}
export function redeemAndroidTicket(secret:string,ticket:string,verifier:string,now=Date.now()){
 if(!secret||ticket.length>10000||!/^[A-Za-z0-9_-]+$/.test(ticket)||!format.test(verifier))throw Error('Invalid ticket');
 const raw=Buffer.from(ticket,'base64url');if(raw.length<30)throw Error('Invalid ticket');
 const cipher=createDecipheriv('aes-256-gcm',key(secret),raw.subarray(0,12));cipher.setAuthTag(raw.subarray(12,28));
 const payload=JSON.parse(Buffer.concat([cipher.update(raw.subarray(28)),cipher.final()]).toString('utf8'));
 const actual=createHash('sha256').update(verifier,'ascii').digest(),expected=Buffer.from(payload.challenge||'','base64url');
 if(!validProfile(payload.profile)||typeof payload.token!=='string'||payload.token.length<1||payload.token.length>4096||!Number.isSafeInteger(payload.expires)||payload.expires<now||payload.expires>now+120000||expected.length!==actual.length||!timingSafeEqual(actual,expected))throw Error('Invalid ticket');
 return {profile:payload.profile,token:payload.token};
}
