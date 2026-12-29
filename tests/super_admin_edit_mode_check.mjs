import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeHandler} from '../api/crm.mjs';
const id='12345678-1234-1234-1234-123456789abc';
const env={CRM_SUPABASE_URL:'https://kudegfuoyuvneflouozl.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'mock',CRM_SUPABASE_ANON_KEY:'mock',CRM_ORIGIN:'https://app.digitaladbird.com'};
let role='SUPER_ADMIN',audit=false,mode=false,missing=false,calls=[];
const handler=makeHandler({env,fetcher:async(url,opts)=>{
 const data=JSON.parse(opts.body),op=url.split('/').at(-1);calls.push({op,data});
 if(op==='da_crm_me')return Response.json({id,roles:[role],auditMode:audit});
 if(op==='da_crm_super_edit_mode'){
  assert.equal(role,'SUPER_ADMIN');
  if(missing)return Response.json({code:'PGRST202'},{status:404});
  if(data.p_action==='set'){mode=data.p_enabled;return Response.json({enabled:mode});}
  return Response.json({enabled:mode&&!audit});
 }
 if(op==='da_crm_set_audit_mode'){audit=data.p_enabled;return Response.json({id,roles:[role],auditMode:audit});}
 return Response.json({ok:true});
}});
async function check(body,status){
 calls=[];const res=await handler(new Request(env.CRM_ORIGIN+'/api/crm',{method:'POST',headers:{origin:env.CRM_ORIGIN,'content-type':'application/json',cookie:'__Host-da-crm='+'A'.repeat(43)},body:JSON.stringify(body)}));
 const out=await res.json();assert.equal(res.status,status,JSON.stringify({body,out,role,mode,audit}));
 if(status===403)assert.equal(calls.filter(x=>!['da_crm_me','da_crm_super_edit_mode'].includes(x.op)).length,0);
 return out;
}
const save={action:'project_progress',op:'save',data:{service_id:id,version:3,stage:'ALL DATA COLLECTED'}};
const note={action:'r5',op:'note_add',data:{customer_id:id,note_channel:'RM',note_text:'Correction'}};
const video={action:'project_review',op:'submit',data:{service_id:id,title:'Test',kind:'VIDEO',drive_url:'https://drive.google.com/file/d/abcdef12345678/view'}};
const decide={action:'project_review',op:'customer_decide',data:{id,decision:'APPROVED',source:'PHONE',note:'Confirmed on call'}};
for(const r of ['ADMIN','RM','PRIMARY_DEV','CUSTOMER']){role=r;await check({action:'setEditMode',enabled:true},403);}
role='SUPER_ADMIN';await check(save,403);await check(note,403);await check(video,403);
assert.equal((await check({action:'setEditMode',enabled:true},200)).user.superEditMode,true);
assert.equal((await check({action:'me'},200)).user.superEditMode,true);
await check(save,200);await check(note,200);await check(video,200);await check(decide,200);
await check({action:'r5',op:'major_work_save',data:{r4_service_id:id,work_stage:'Development'}},200);
await check({action:'campaigns',op:'status',data:{}},200);
await check({action:'leads',op:'lead_edit',data:{}},200);
await check({action:'reports',op:'save',data:{source_role:'RM'}},200);
assert.equal((await check({action:'setEditMode',enabled:false},200)).user.superEditMode,false);
await check(save,403);await check(note,403);
role='ADMIN';mode=true;await check(save,403);await check({action:'setEditMode',enabled:true},403);
role='SUPER_ADMIN';missing=true;await check(save,403);missing=false;
audit=true;await check(save,403);
assert.equal((await check({action:'setEditMode',enabled:true},200)).user.auditMode,false);
assert.equal((await check({action:'setAuditMode',enabled:true},200)).user.auditMode,true);
assert.equal(mode,false);await check(save,403);
const sql=fs.readFileSync('supabase/migrations/20261229030000_super_admin_edit_mode.sql','utf8');
for(const text of ["s.user_id=u","r.role='SUPER_ADMIN'","s.expires_at>now()","NOT s.audit_mode","crm.super_edit_active(p_hash,u)","crm.super_edit_mode_events","REVOKE ALL ON FUNCTION crm.super_edit_active"])assert.ok(sql.includes(text),text);
console.log('PASS: Super Admin session override, role isolation, normal-mode restoration, legacy audit lock and missing-migration fail-closed; mocked API and static SQL checks.');
