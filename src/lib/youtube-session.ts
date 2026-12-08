import {createHash} from 'node:crypto';
export function validProfile(id:string){return /^[a-zA-Z0-9_-]{1,100}$/.test(id)&&id!=='prof-kids'}
export function sessionName(id:string){return `hub_yt_${createHash('sha256').update(id).digest('hex').slice(0,24)}`}
