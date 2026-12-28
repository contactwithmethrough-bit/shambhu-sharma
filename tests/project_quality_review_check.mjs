import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makeHandler} from '../api/crm.mjs';
const env={CRM_SUPABASE_URL:'https://kudegfuoyuvneflouozl.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'mock',CRM_SUPABASE_ANON_KEY:'mock',CRM_ORIGIN:'https://app.digitaladbird.com'};
const id='12345678-1234-1234-1234-123456789abc';
let me={id,roles:['PRIMARY_DEV'],auditMode:false},calls=[];
const handler=makeHandler({env,fetcher:async(url,opts)=>{
 const body=JSON.parse(opts.body);calls.push({url,body});
 if(url.endsWith('/da_crm_me'))return Response.json(me);
 assert.ok(url.endsWith('/da_crm_project_review'));assert.deepEqual(Object.keys(body).sort(),['p_action','p_data','p_hash']);
 return Response.json(body.p_data);
}});
async function check(op,data,status,extra={},auth=true){
 calls=[];const response=await handler(new Request(env.CRM_ORIGIN+'/api/crm',{method:'POST',headers:{origin:env.CRM_ORIGIN,'content-type':'application/json',...(auth?{cookie:'__Host-da-crm='+'A'.repeat(43)}:{})},body:JSON.stringify({action:'project_review',op,data,...extra})}));
 const result=await response.json();assert.equal(response.status,status,JSON.stringify(result));if(status!==200)assert.ok(!calls.some(x=>x.url.endsWith('/da_crm_project_review')));return result.result;
}
const data={service_id:id,title:'Demo video',kind:'VIDEO',drive_url:'https://drive.google.com/open?id=abcdefghijk&resourcekey=abc',note:'internal'};
assert.equal((await check('submit',data,200)).drive_url,'https://drive.google.com/file/d/abcdefghijk/view?resourcekey=abc');
await check('submit',{...data,drive_url:'https://drive.google.com.evil.test/file/d/abcdefghijk/view'},400);
await check('submit',{...data,drive_url:'https://drive.google.com/drive/folders/abcdefghijk'},400);
await check('submit',{...data},400,{targetId:id});await check('submit',{...data,service_id:'bad'},400);
await check('list',{},401,{},false);await check('services',{groups:true,service_key:'meta_ads'},200);
me.auditMode=true;await check('submit',data,403);await check('list',{},200);
me.auditMode=false;me.mustChangePassword=true;await check('list',{},403);
const sandbox={window:{}};vm.runInNewContext(fs.readFileSync('crm/project-stage-labels.js','utf8'),sandbox);
const stages=sandbox.window.daProjectStages;
assert.equal(stages.label('I HAVE CALLED THE CUSTOMER'),'Customer Consultation Completed');
assert.equal(stages.label('META ADS IS LIVE'),'Campaign Live');
const choices=[{label:'WEBSITE HANDOVER'},{label:'CRM COMPLETED AND DELIVERED'},{label:'IN PROGRESS'}];
assert.equal(stages.choices('website_status',choices,'').length,2);
assert.equal(stages.choices('website_status',choices,'CRM COMPLETED AND DELIVERED').length,3);
const sql=fs.readFileSync('supabase/migrations/20261228200000_project_quality_review.sql','utf8');
for(const token of ['crm.r7_can(u,','NOT audit_mode','FOR UPDATE','r.released_at IS NOT NULL','mode=\'CUSTOMER\' THEN \'{}\'::jsonb','UNIQUE(series_id,version)','TO service_role','v.company_decision<>\'APPROVED\'','z.version>r.version'])assert.ok(sql.includes(token),token);
assert.ok(!/DROP TABLE|DELETE FROM|UPDATE crm\.primary_progress|UPDATE crm\.major_progress/i.test(sql));
console.log('PASS: mocked API auth, scope payload, Google Drive canonicalization, audit/temporary password, preserved stage keys, and static SQL workflow contracts.');
console.log('NOTE: database execution, actual service authorization, and browser Drive playback must be tested after migration.');
