// Server only. One event from the current assignment RPC; no queue scan or public recipient input.
import template from './assignment-email-template.cjs';
const {buildAssignmentEmail}=template;
const sender='notifications@digitaladbird.com';
const kinds=['CUSTOMER','MANAGER','PRIMARY_DEV','MAJOR_DEV','RM'];
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const audit=v=>typeof v==='string'&&/^[1-9][0-9]{0,18}$/.test(v)&&BigInt(v)<=9223372036854775807n;
const email=v=>typeof v==='string'&&v.length<=254&&/^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+\.[^\s@<>(),;:"\\]+$/.test(v);
const validKey=v=>typeof v==='string'&&/^xkeysib-[A-Za-z0-9_-]+$/.test(v);
const fixed=(status,reason=null,id=null)=>({status,reason,id});
const cleanMessageId=v=>typeof v==='string'&&v.trim().length>0&&v.length<=512&&!/[\x00-\x1f\x7f]/.test(v);

function render(a){
 const {payload:p,kind,email:address}=a;
 if(!kinds.includes(kind)||!email(address)||!p||!p.customer||!Array.isArray(p.team)||!Array.isArray(p.managers)||!['PRIMARY_DEV','MAJOR_DEV'].includes(p.assigned_role)||p.team.length>3||
    !p.team.every(t=>t&&['PRIMARY_DEV','MAJOR_DEV','RM'].includes(t.role))||new Set(p.team.map(t=>t.role)).size!==p.team.length||
    !p.team.some(t=>t.role===p.assigned_role&&t.id===p.assigned_assignee_id))throw Error('INVALID_TEMPLATE');
 const eligible=kind==='CUSTOMER'?[p.customer]:kind==='MANAGER'?p.managers:p.team.filter(t=>t.role===kind);
 if(!eligible.some(t=>typeof t?.email==='string'&&t.email.trim().toLowerCase()===address))throw Error('INVALID_TEMPLATE');
 if(['CUSTOMER','MANAGER'].includes(kind)&&!p.team.some(t=>t.role==='RM'))throw Error('INVALID_TEMPLATE');
 const m=buildAssignmentEmail(p,kind);
 if(typeof m.subject!=='string'||m.subject.length>998||/[\r\n\x00]/.test(m.subject)||m.htmlBody.length>100000||m.body.length>30000)throw Error('INVALID_TEMPLATE');
 return {sender:{name:'Digital AdBird',email:sender},to:[{email:address}],subject:m.subject,textContent:m.body,htmlContent:m.htmlBody};
}

async function deliver(payload,key,fetcher){
 let response;
 try{
  response=await fetcher('https://api.brevo.com/v3/smtp/email',{
   method:'POST',headers:{'api-key':key,accept:'application/json','content-type':'application/json'},
   body:JSON.stringify(payload),signal:AbortSignal.timeout(5000),redirect:'error'
  });
 }catch{return fixed('UNKNOWN','NETWORK_AMBIGUOUS');}
 if(response?.status===201){
  let body;try{body=await response.json();}catch{return fixed('UNKNOWN','INVALID_RESPONSE');}
  return cleanMessageId(body?.messageId)?fixed('ACCEPTED',null,body.messageId):fixed('UNKNOWN','INVALID_RESPONSE');
 }
 // Definitive validation/auth/limit responses only. Everything else is ambiguous.
 if([400,401,403,404,405,406,413,415,422,429].includes(response?.status))return fixed('REJECTED','PROVIDER_REJECTED');
 return fixed('UNKNOWN','PROVIDER_AMBIGUOUS');
}

export function dispatchConfigured(env){return env.CRM_ASSIGNMENT_EMAIL_MODE==='ACTIVE_AFTER_IMPORT'&&validKey(env.BREVO_API_KEY);}

export async function dispatchAssignment({rpc,p_hash,auditId,env,fetcher=fetch,now=()=>Date.now()}){
 const summary={status:'DISABLED',accepted:0,rejected:0,unknown:0,held:0,unprocessed:0};
 if(!dispatchConfigured(env))return summary;
 if(auditId===null)return {...summary,status:'NO_CHANGE'};
 if(!audit(auditId)||!/^[0-9a-f]{64}$/.test(p_hash))return {...summary,status:'REVIEW_REQUIRED'};
 const key=env.BREVO_API_KEY,deadline=now()+20000;
 let list;
 try{list=await rpc('c61_list',{p_hash,p_audit:auditId});}catch{return {...summary,status:'REVIEW_REQUIRED'};}
 if(list?.status==='DISABLED')return summary;
 if(list?.status!=='READY'||!Array.isArray(list.keys)||list.keys.length>12||
    !list.keys.every(k=>typeof k==='string'&&k.length>0&&k.length<=180)||new Set(list.keys).size!==list.keys.length||
    !Number.isSafeInteger(list.remaining)||list.remaining<list.keys.length)return {...summary,status:'REVIEW_REQUIRED'};
 summary.status='PROCESSED';summary.unprocessed=list.remaining;
 for(const recipient of list.keys){
  if(now()>=deadline){summary.status='PARTIAL';break;}
  let claim,a;
  try{
   claim=await rpc('c61_claim',{p_hash,p_audit:auditId,p_key:recipient});
   if(claim?.status!=='CLAIMED'){
    if(!claim||typeof claim.status!=='string'){summary.status='REVIEW_REQUIRED';break;}
    if(['DISABLED','QUOTA_HELD'].includes(claim.status)){summary.status='PARTIAL';break;}
    summary.held++;summary.unprocessed--;continue;
   }
   if(!uuid(claim.token)){summary.status='REVIEW_REQUIRED';break;}
   // This database RPC rechecks the current team, contact, quota claim and kill switch,
   // and authorizes exactly once. No replay if its response is lost.
   a=await rpc('c61_authorize',{p_hash,p_token:claim.token});
   if(a?.status!=='AUTHORIZED'){
    if(!a||typeof a.status!=='string'){summary.status='REVIEW_REQUIRED';break;}
    summary.held++;summary.unprocessed--;
    if(a.status==='DISABLED'){summary.status='PARTIAL';break;}
    continue;
   }
  }catch{summary.status='REVIEW_REQUIRED';break;}
  let payload,outcome;
  try{payload=render(a);}catch{outcome=fixed('REJECTED','INVALID_TEMPLATE');}
  // No delayed provider call after the bounded invocation time. Record as unknown
  // conservatively rather than retry an authorized claim in another invocation.
  if(!outcome&&now()>=deadline)outcome=fixed('UNKNOWN','NETWORK_AMBIGUOUS');
  if(!outcome)outcome=await deliver(payload,key,fetcher);
  summary[outcome.status.toLowerCase()]++;summary.unprocessed--;
  try{
   const ok=await rpc('c61_finish',{p_hash,p_token:claim.token,p_status:outcome.status,p_message_id:outcome.id,p_reason:outcome.reason});
   if(ok!==true){summary.status='REVIEW_REQUIRED';break;}
  }catch{summary.status='REVIEW_REQUIRED';break;}
  // One ambiguous outcome or provider failure stops further calls for this event.
  if(outcome.status==='UNKNOWN'){summary.status='REVIEW_REQUIRED';break;}
  if(outcome.reason==='PROVIDER_REJECTED'){summary.status='PARTIAL';break;}
 }
 if(summary.status==='PROCESSED'&&summary.unprocessed>0)summary.status='PARTIAL';
 return summary;
}
