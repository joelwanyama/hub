// Temporary, read-only deployment probe. Never connects to user data or enables the vault.
const valid=x=>/^[a-f0-9]{64}$/.test(x||'');
function equal(a,b){if(!valid(a)||!valid(b))return false;let d=0;for(let i=0;i<64;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
const reply=(body,status)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
export default {async fetch(req,env){
 const u=new URL(req.url),header=req.headers.get('authorization')||'';
 if(req.method!=='GET'||u.pathname!=='/probe'||u.search||!equal(header.startsWith('Bearer ')?header.slice(7):'',env.PROBE_TOKEN)||!env.CLOSED_VAULT?.fetch)return reply({error:'Not found'},404);
 try{
  // Intentionally lacks the internal gateway secret; an unconfigured vault must deny it.
  const r=await env.CLOSED_VAULT.fetch(new Request(`https://preview.invalid/api/sync-preview/${'a'.repeat(64)}`,{headers:{authorization:`Bearer ${'b'.repeat(64)}`,'x-hub-sync-invitation':'c'.repeat(64)}}));
  return reply({serviceBindingResponded:true,closedVaultStatus:r.status},200);
 }catch{return reply({error:'Bound service unavailable'},503)}
}};
