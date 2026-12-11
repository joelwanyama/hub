// Local integration harness ONLY. Contains public fixture credentials, never deploy.
import {admitSyncPreview} from './admission.mjs';
export {PreviewBudget} from './budget.mjs';
export {SyncVault} from '../sync-vault-lab/worker.mjs';
export default {async fetch(req,env){
 if(env.LOCAL_INTEGRATION_ONLY!=='yes')return new Response(null,{status:404});
 const preview={SYNC_PREVIEW_MODE:'invitation-v1',SYNC_PREVIEW_ORIGIN:'http://localhost:3118',SYNC_PREVIEW_INVITE:'c'.repeat(64),SYNC_PREVIEW_ACCOUNTS:['a'.repeat(64),'6ec7a70857601f81ea6cf365b55ec9d72d2ea4d9f2c42f7eff99f8ad57f8560c'].join(','),
  SYNC_PREVIEW_BUDGET:env.BUDGET.get(env.BUDGET.idFromName('global')),
  SYNC_PREVIEW_VAULT:{fetch(r){const m=/^\/v1\/vault\/([a-f0-9]{64})$/.exec(new URL(r.url).pathname);if(!m)return new Response(null,{status:404});return env.VAULT.get(env.VAULT.idFromName(m[1])).fetch(r)}}};
 return admitSyncPreview(req,preview);
}};
