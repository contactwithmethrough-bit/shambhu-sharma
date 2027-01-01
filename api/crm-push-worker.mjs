import { pushConfig, authorizedWorker, sendPush } from '../server/web-push.mjs';
export function makePushWorker(env=process.env,fetcher=fetch){
 return async req=>{
  const reply=(status,body)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
  if(req.method!=='POST')return reply(405,{error:'Method not allowed'});
  const cfg=pushConfig(env);
  if(!cfg)return reply(503,{error:'Push disabled'});
  if(!authorizedWorker(req.headers.get('authorization'),cfg.secret))return reply(403,{error:'Forbidden'});
  let base;try{base=new URL(env.CRM_SUPABASE_URL);if(base.protocol!=='https:'||base.pathname!=='/'||base.username||base.password||base.search||base.hash||!env.CRM_SUPABASE_SERVICE_ROLE_KEY)throw Error();}catch{return reply(503,{error:'Database unavailable'});}
  const rpc=async(name,data)=>{
   const key=env.CRM_SUPABASE_SERVICE_ROLE_KEY;
   const res=await fetcher(base.origin+'/rest/v1/rpc/da_crm_r61_push_'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'content-type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(8000)});
   if(!res.ok)throw Error('RPC failed');return res.json();
  };
  try{
   const jobs=await rpc('claim',{});if(!Array.isArray(jobs))throw Error('Bad queue');
   const results=await Promise.all(jobs.map(async j=>{
    let status=0;
    try{status=await sendPush(cfg,j.subscription,{id:j.notification_id},String(j.notification_id).replace(/-/g,''),fetcher);}catch{}
    await rpc('finish',{p_id:j.id,p_lease:j.lease,p_status:status});
    return status>=200&&status<300;
   }));
   return reply(200,{claimed:jobs.length,accepted:results.filter(Boolean).length});
  }catch{return reply(503,{error:'Push worker unavailable'});}
 };
}
export const POST=makePushWorker();
