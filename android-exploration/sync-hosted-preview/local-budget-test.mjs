// Local test harness ONLY. No hosted route and no access to vault contents.
export {PreviewBudget} from './budget.mjs';
export default {async fetch(req,env){
 if(env.LOCAL_TEST_ONLY!=='yes')return new Response(null,{status:404});
 const u=new URL(req.url);if(u.pathname!=='/budget'||u.search||req.method!=='POST')return new Response(null,{status:404});
 const method=req.headers.get('x-sync-method')||'';
 return env.BUDGET.get(env.BUDGET.idFromName('global')).fetch(new Request('https://internal/',{method:'POST',headers:{'x-sync-method':method}}));
}};
