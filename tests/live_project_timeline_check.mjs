import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makeHandler} from '../api/crm.mjs';
const id='12345678-1234-1234-1234-123456789abc';
const env={CRM_SUPABASE_URL:'https://kudegfuoyuvneflouozl.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'mock',CRM_SUPABASE_ANON_KEY:'mock',CRM_ORIGIN:'https://app.digitaladbird.com'};
let role='PRIMARY_DEV',audit=false,mode=false,called=[];
const handler=makeHandler({env,fetcher:async(url,opts)=>{
 const data=JSON.parse(opts.body),op=url.split('/').at(-1);called.push(op);
 if(op==='da_crm_me')return Response.json({id,roles:[role],auditMode:audit});
 if(op==='da_crm_super_edit_mode')return Response.json({enabled:mode&&!audit});
 if(op==='da_crm_project_timeline')return Response.json({ok:true,action:data.p_action});
 return Response.json({ok:true});
}});
async function check(op,data,status){
 called=[];const res=await handler(new Request(env.CRM_ORIGIN+'/api/crm',{method:'POST',headers:{origin:env.CRM_ORIGIN,'content-type':'application/json',cookie:'__Host-da-crm='+'A'.repeat(43)},body:JSON.stringify({action:'project_timeline',op,data:{service_id:id,...data}})}));
 const out=await res.json();assert.equal(res.status,status,JSON.stringify({op,data,role,mode,audit,out}));assert.equal(called.includes('da_crm_project_timeline'),status===200);
}
for(const r of ['ADMIN','SUPER_ADMIN','RM','CUSTOMER','PRIMARY_DEV','MAJOR_DEV']){
 role=r;mode=false;await check('read',{},200);
 const dev=r.endsWith('_DEV');await check('start',{setup:'EXISTING'},dev?200:403);await check('mark_done',{version:1,day:1},dev?200:403);await check('extend',{version:1,days:2,reason:'Scope revised'},403);
}
role='SUPER_ADMIN';mode=true;await check('extend',{version:1,days:2,reason:'Scope revised'},200);await check('external_resume',{version:1},200);
audit=true;await check('extend',{version:1,days:2,reason:'Scope revised'},403);audit=false;
role='PRIMARY_DEV';await check('start',{setup:'BOGUS'},400);await check('start',{days:0},400);await check('mark_done',{version:1,day:0},400);await check('external_wait',{version:1,reason:'PLATFORM'},200);await check('external_wait',{version:1,reason:'INVALID'},400);await check('read',{customer_id:id},400);
const sql=fs.readFileSync('supabase/migrations/20261229060000_live_project_timeline.sql','utf8'),js=fs.readFileSync('crm/crm-live-timeline.js','utf8'),main=fs.readFileSync('crm/crm.js','utf8');
const counts={};for(const m of sql.matchAll(/^\('([^']+)','([^']+)',(\d+),/gm)){const key=m[1]+':'+m[2];counts[key]??=[];counts[key].push(Number(m[3]));}
for(const [key,n] of Object.entries({'meta_ads:EXISTING':3,'meta_ads:NEW':7,'google_ads:STANDARD':5,'website:STANDARD':15,'crm:STANDARD':15,'seo:STANDARD':7,'gmb:STANDARD':3,'social:STANDARD':7,'whatsapp_api:STANDARD':7,'app:STANDARD':30}))assert.deepEqual(counts[key],Array.from({length:n},(_,i)=>i+1),key);
for(const x of ['crm.r7_can(u,x.customer_id,sid)','crm.super_edit_active(p_hash,u)','NOT ss.audit_mode','min(a.assigned_at)','Asia/Kolkata','SELECT DISTINCT d::date','crm.r10_completed(sid)','r8_review_versions','e.kind=\'CAMPAIGN_WAIT\'','FINAL COMPLETION MUST COME FROM ACTUAL PROJECT STATUS','ON CONFLICT(service_id) DO NOTHING','GRANT EXECUTE ON FUNCTION public.da_crm_project_timeline'])assert.ok(sql.includes(x),x);
assert.ok(sql.includes("CASE WHEN mode='CUSTOMER' THEN '{}'::jsonb"));assert.ok(!sql.includes('e.note'));
const ctx=vm.createContext({Intl,Date});vm.runInContext(js.slice(0,js.indexOf('async function r10TimelineRequest')),ctx);assert.equal(ctx.r10Date('2026-12-29'),'29 Dec 2026');assert.equal(ctx.r10Date(null),'Not recorded');
assert.ok(main.includes('r10TimelinePage(id,'));assert.ok(main.includes("el('h2',s.customer||s.business)"));assert.ok(js.includes("s.customer||s.business||'Customer'"));assert.ok(js.includes('t.completed_at?r10Time(t.completed_at)'));assert.ok(js.includes('20000'));
console.log('PASS: timeline API role gates, request validation, all 99 day templates, read-only customer data, actual completion and IST calendar/pause SQL structure, date rendering. SQL not executed in this test.');
