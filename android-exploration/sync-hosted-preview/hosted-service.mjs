// Closed research service. No public route, workers.dev endpoint, or default admission settings.
// It must only be called by a trusted gateway service binding; never deploy the local harness.
import {admitSyncPreview} from './admission.mjs';
export {PreviewBudget} from './budget.mjs';
export {SyncVault} from '../sync-vault-lab/worker.mjs';
const hex=/^[a-f0-9]{64}$/;
function same(a,b){if(!hex.test(a||'')||!hex.test(b||''))return false;let v=0;for(let i=0;i<64;i++)v|=a.charCodeAt(i)^b.charCodeAt(i);return v===0}
const denied=()=>new Response(JSON.stringify({error:'Sync preview access denied'}),{status:403,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {async fetch(req,env){
 if(same(env.SYNC_PREVIEW_INVITE,env.SYNC_PREVIEW_GATEWAY_SECRET)||!same(req.headers.get('x-hub-internal-gateway'),env.SYNC_PREVIEW_GATEWAY_SECRET)||!env.SYNC_PREVIEW_BUDGET_DO||!env.SYNC_PREVIEW_VAULT_DO)return denied();
 const budget=env.SYNC_PREVIEW_BUDGET_DO.get(env.SYNC_PREVIEW_BUDGET_DO.idFromName('global-v1'));
 const vault={fetch(r){const match=/^\/v1\/vault\/([a-f0-9]{64})$/.exec(new URL(r.url).pathname);if(!match)return denied();return env.SYNC_PREVIEW_VAULT_DO.get(env.SYNC_PREVIEW_VAULT_DO.idFromName(match[1])).fetch(r)}};
 return admitSyncPreview(req,{...env,SYNC_PREVIEW_BUDGET:budget,SYNC_PREVIEW_VAULT:vault});
}};
