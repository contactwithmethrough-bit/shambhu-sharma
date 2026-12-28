import assert from 'node:assert/strict';
import fs from 'node:fs';
import {makeHandler} from '../api/crm.mjs';
const env={CRM_SUPABASE_URL:'https://kudegfuoyuvneflouozl.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'mock',CRM_SUPABASE_ANON_KEY:'mock',CRM_ORIGIN:'https://app.digitaladbird.com'};
const id='12345678-1234-1234-1234-123456789abc';
let me={id,roles:['PRIMARY_DEV'],auditMode:false},calls=[];
const handler=makeHandler({env,fetcher:async(url,opts)=>{
 const body=JSON.parse(opts.body);calls.push({url,body});
 if(url.endsWith('/da_crm_me'))return Response.json(me);
 assert.ok(url.endsWith('/da_crm_project_progress'));assert.deepEqual(Object.keys(body).sort(),['p_action','p_data','p_hash']);
 return Response.json(body.p_data);
}});
async function check(op,data,status,extra={},auth=true){
 calls=[];const response=await handler(new Request(env.CRM_ORIGIN+'/api/crm',{method:'POST',headers:{origin:env.CRM_ORIGIN,'content-type':'application/json',...(auth?{cookie:'__Host-da-crm='+'A'.repeat(43)}:{})},body:JSON.stringify({action:'project_progress',op,data,...extra})}));
 const result=await response.json();assert.equal(response.status,status,JSON.stringify(result));if(status!==200)assert.ok(!calls.some(x=>x.url.endsWith('/da_crm_project_progress')));return result.result;
}
const save={service_id:id,version:3,stage:'ALL DATA COLLECTED',note:'internal'};
await check('save',save,200);
await check('save',{...save,version:'3'},400);
await check('save',{...save,service_id:'not-a-uuid'},400);
await check('save',{...save,note:'x'.repeat(1001)},400);
await check('save',save,400,{targetId:id});
await check('services',{category:'PRIMARY',service_key:'meta_ads',bucket:'IN_PROGRESS',stage:'Script Prepared',offset:50},200);
await check('services',{category:'INVALID'},400);
await check('services',{offset:-1},400);
await check('customer_catalog',{active:true},403);
me.auditMode=true;await check('save',save,403);await check('history',{service_id:id},200);
me={id,roles:['CUSTOMER'],auditMode:false};await check('save',save,403);await check('detail',{service_id:id},200);
me={id,roles:['SUPER_ADMIN'],auditMode:false};await check('customer_catalog',{active:true},200);await check('customers',{active:false,service_key:'website',offset:50,search:'Example'},200);
await check('detail',{service_id:id},401,{},false);
const js=fs.readFileSync('crm/crm.js','utf8'),sql=fs.readFileSync('supabase/migrations/20261229010000_project_work_progress_master.sql','utf8'),css=fs.readFileSync('crm/crm-project-review-v8.css','utf8');
for(const str of ['r9CustomerMenu','r9ProjectCatalog','r9ServiceMenu','r9StageMenu','r9Quick','r9History','Customer Accounts','Customer Login Linking','Attach Drive Link / Submit for Review'])assert.ok(js.includes(str),str);
for(const str of ['count(DISTINCT customer_id)','crm.r7_can(u,s.customer_id,s.id)','NOT audit_mode','FOR UPDATE','VERSION CHANGED','crm.r4_service_access','da_crm_lifecycle_v2','da_crm_r5_operations','STATUS_UNVERIFIED','crm.r9_stage_events','mode=\'CUSTOMER\'','TO service_role','campaign_temporary','campaign_permanent','crm.dropdown_options','r9_extra_progress'])assert.ok(sql.includes(str),str);
assert.ok(css.includes('grid-template-columns:minmax(0,1fr)'));assert.ok(!/DROP TABLE|TRUNCATE|DELETE FROM crm\./i.test(sql));
console.log('PASS: mocked role/target/audit/input gates, category/stage navigation, responsive cards, and static canonical progress, audit and campaign guards.');
console.log('NOTE: database runtime, real permissions, device layout and actual uploads require post-migration testing.');
