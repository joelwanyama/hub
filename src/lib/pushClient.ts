"use client";
import {readSavedListForEdit} from './myList';import {readSportsFollowsForEdit} from './sportsFollows';
export const pushAvailableHere=()=>typeof window!=='undefined'&&window.location.hostname!=='hub-android-staging.hub-2d4.workers.dev';
const API='https://hub-notifications.hub-2d4.workers.dev';
const tokenKey='hub_push_device_token_v1';
function token(){let t=localStorage.getItem(tokenKey);if(!t){const b=crypto.getRandomValues(new Uint8Array(32));t=btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');localStorage.setItem(tokenKey,t)}return t}
export async function pushConfig(){const response=await fetch(`${API}/config`);if(!response.ok)throw Error('Push service is unavailable.');return (await response.json()).publicKey as string}
export function decodeKey(value:string){const s=atob(value.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-value.length%4)%4));return Uint8Array.from(s,c=>c.charCodeAt(0))}
// Serialize preference writes and unsubscribe within this tab. Otherwise a slow
// old-profile request can finish after a new profile or opt-out and restore it.
let pushWrites:Promise<unknown>=Promise.resolve();
function ordered<T>(operation:()=>Promise<T>):Promise<T>{const task=pushWrites.then(operation,operation);pushWrites=task.catch(()=>{});return task}
export function syncPush(profile:string,subscription:PushSubscription,isCurrent:()=>boolean=()=>true){return ordered(async()=>{if(!isCurrent())return false;const follows=readSportsFollowsForEdit(profile);const titles=readSavedListForEdit(profile).map(x=>x.id).filter(x=>/^tmdb-(movie|tv|anime)-\d{1,9}$/.test(x)).slice(0,12);const r=await fetch(`${API}/subscribe`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:token(),subscription:subscription.toJSON(),preferences:{matches:follows.matches,leagues:follows.leagues,titles}}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Could not save notification preferences.');return true})}
export function disablePush(reg:ServiceWorkerRegistration){return ordered(async()=>{const t=localStorage.getItem(tokenKey);if(t){const r=await fetch(`${API}/unsubscribe`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:t}),signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Could not turn off alerts. Try again.')}const sub=await reg.pushManager.getSubscription();if(sub)await sub.unsubscribe();localStorage.removeItem('hub_push_active_v1');localStorage.removeItem(tokenKey)})}
export async function testPush(){const t=localStorage.getItem(tokenKey);if(!t)throw Error('Enable alerts first.');const r=await fetch(`${API}/test`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:t})});if(!r.ok)throw Error(r.status===429?'Please wait a minute before testing again.':'Could not send the test alert.');}
