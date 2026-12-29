import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeHandler} from '../api/crm.mjs';
const env={CRM_SUPABASE_URL:'https://kudegfuoyuvneflouozl.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'mock',CRM_SUPABASE_ANON_KEY:'mock',CRM_ORIGIN:'https://app.digitaladbird.com'};
const id='12345678-1234-1234-1234-123456789abc';
let roles=['ADMIN'],calls=[];
const handler=makeHandler({env,fetcher:async(url,opts)=>{
 const body=JSON.parse(opts.body);calls.push({url,body});
 if(url.endsWith('/da_crm_me'))return Response.json({id,roles,auditMode:false});
 if(url.endsWith('/da_crm_super_edit_mode'))return Response.json({enabled:false});
 return Response.json({ok:true});
}});
async function check(role,action,op,data,status,extra={}) {
 roles=[role];calls=[];
 const req=new Request(env.CRM_ORIGIN+'/api/crm',{method:'POST',headers:{origin:env.CRM_ORIGIN,'content-type':'application/json',cookie:'__Host-da-crm='+'A'.repeat(43)},body:JSON.stringify({action,op,data,...extra})});
 const res=await handler(req);const body=await res.json();
 assert.equal(res.status,status,JSON.stringify({role,action,op,body}));
 const operations=calls.filter(x=>!x.url.endsWith('/da_crm_me')&&!x.url.endsWith('/da_crm_super_edit_mode'));
 if(status===403)assert.equal(operations.length,0,'Forbidden write reached DB');
 if(status===200)assert.ok(operations.length>0,'Expected authorized RPC');
}
const stage={service_id:id,version:3,stage:'ALL DATA COLLECTED'};
const design={r4_service_id:id,design_approval:'APPROVED',idempotency_key:'design-1'};
for(const r of ['ADMIN','SUPER_ADMIN']){
 await check(r,'project_progress','save',stage,403);
 await check(r,'project_progress','detail',{service_id:id},200);
 await check(r,'r5','creative_approve',{r4_service_id:id},200);
 await check(r,'r5','major_work_save',design,200);
 await check(r,'r5','major_work_save',{...design,work_stage:'Development'},403);
 await check(r,'r5','note_add',{customer_id:id,note_channel:'RM',note_text:'note'},403);
 await check(r,'r5','assignments_save',{customer_id:id},200);
 await check(r,'r5','receipt_edit',{canonical_receipt_id:id},200);
 await check(r,'campaigns','status',{},403);
 await check(r,'leads','bulk_add',{},403);
 await check(r,'reports','save',{source_role:'PRIMARY_DEV'},403);
}
for(const type of ['admin','rm'])await check('ADMIN','createUser',undefined,undefined,403,{type});
await check('PRIMARY_DEV','project_progress','save',stage,200);
await check('RM','project_progress','save',stage,403);
await check('RM','r5','creative_approve',{},403);
await check('PRIMARY_DEV','r5','note_add',{customer_id:id,note_channel:'RM',note_text:'note'},403);
for(const role of ['PRIMARY_DEV','MAJOR_DEV']){
 await check(role,'r5','note_add',{customer_id:id,r4_service_id:id,note_channel:'DEVELOPER',note_text:'note'},200);
 await check(role,'r5','note_add',{customer_id:id,note_channel:'DEVELOPER',note_text:'note'},403);
 await check(role,'r5','note_edit',{note_id:id,note_text:'updated'},200);
}
await check('ADMIN','r5','note_edit',{note_id:id,note_text:'updated'},403);
await check('CUSTOMER','r5','note_edit',{note_id:id,note_text:'updated'},403);
await check('MAJOR_DEV','r5','major_work_save',design,403);
await check('MAJOR_DEV','r5','major_work_save',{r4_service_id:id,work_stage:'Development'},200);
await check('RM','r5','note_add',{customer_id:id,note_channel:'RM',note_text:'note'},200);
await check('RM','r5','note_add',{customer_id:id,note_channel:'DEVELOPER',note_text:'note'},403);
await check('PRIMARY_DEV','campaigns','status',{},200);
await check('RM','reports','save',{source_role:'RM'},200);
const sql=fs.readFileSync('supabase/migrations/20261229020000_role_permission_separation.sql','utf8');
assert.ok(sql.includes("mode='DEV' AND x.service_state='ACTIVE'"));
assert.ok(sql.includes('MANAGEMENT APPROVAL ONLY'));
assert.ok(sql.includes('REVOKE ALL ON FUNCTION public.da_crm_r5_operations_role_split_impl'));
console.log('PASS: 40 mocked direct role/action checks and SQL boundary assertions (not a live database test).');
