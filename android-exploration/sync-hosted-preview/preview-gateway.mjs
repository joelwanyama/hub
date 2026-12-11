// Unwired gateway component for an isolated sync preview. Defaults closed.
// Does not serve the Hub UI or proxy production APIs.
import {bridgeSyncPreview} from './gateway-bridge.mjs';
export default {async fetch(req,env){
 if(env.SYNC_PREVIEW_GATEWAY_ENABLED!=='1')return new Response(null,{status:404,headers:{'cache-control':'no-store'}});
 return bridgeSyncPreview(req,env);
}};
