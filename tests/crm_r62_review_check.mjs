import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const js=read('crm/r4-payment-panel.js'),shell=read('crm/crm-adaptive-shell.js');
const summarize=vm.runInNewContext(js.slice(js.indexOf('function r62AssignmentSummary'),js.indexOf('async function readAssignmentSummary'))+';r62AssignmentSummary');
const rm={rm_user_id:'RM1',name:'Assigned RM',account_state:'ACTIVE'};
const svc=(project_id,category,role)=>({project_id,category,state:'ACTIVE',advance_verified:true,assigned_dev:{assignee_id:role,role,name:role,account_state:'ACTIVE'}});
assert.equal(summarize({common_rm:rm,services:[svc('p','PRIMARY','PRIMARY_DEV'),svc('p','MAJOR','MAJOR_DEV'),svc('q','MAJOR','MAJOR_DEV')]},'p').status,'Assigned');
assert.equal(summarize({common_rm:rm,services:[svc('p','PRIMARY','MAJOR_DEV')]},'p').status,'Unavailable');
assert.equal(summarize({common_rm:rm,services:[svc('p','MAJOR','PRIMARY_DEV')]},'p').status,'Unavailable');
assert.equal(summarize({common_rm:rm,services:[svc('p','PRIMARY','PRIMARY_DEV'),{...svc(null,'MAJOR','MAJOR_DEV'),state:'CLOSED'}]},'p').status,'Assigned');
assert.match(shell,/selected=label;snap\.filter=label;render\(\)/);
assert.match(shell,/r9Page\('home-assignment','Assign project',\(\)=>daShellAssign\(snap\)\)/);
console.log('PASS R62 review: assignment role mismatch fail-closed, project identity, closed service exclusion, filter restoration contract.');
// Exercise actual R61 API handler + candidate assignment bridge with synthetic RPC responses.
const {makeHandler}=await import('../api/crm.mjs');
const cid='11111111-1111-4111-8111-111111111111',pid='22222222-2222-4222-8222-222222222222';
const env={CRM_SUPABASE_URL:'https://kudegfuoyuvneflouozl.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'synthetic-test-only',CRM_SUPABASE_ANON_KEY:'synthetic',CRM_ORIGIN:'https://app.digitaladbird.com'};
const ws={customer_id:cid,common_rm:rm,services:[svc(pid,'PRIMARY','PRIMARY_DEV')]};
let role={id:'admin',roles:['ADMIN'],auditMode:false},calls=[];
const fetcher=async(url,init)=>{
 const u=String(url);
 if(u.endsWith('/rest/v1/rpc/da_crm_me'))return Response.json(role);
 if(u.endsWith('/rest/v1/rpc/da_crm_r5_operations')){
  const req=JSON.parse(init.body);calls.push(req);return Response.json(req.p_action==='customer_workspace'?ws:{ok:true});
 }
 throw Error('Unexpected synthetic endpoint '+u);
};
const handler=makeHandler({env,fetcher});
const api=async(action,data)=>{
 const req=new Request('https://app.digitaladbird.com/api/crm',{method:'POST',headers:{origin:'https://app.digitaladbird.com','content-type':'application/json',cookie:'__Host-da-crm='+'B'.repeat(43)},body:JSON.stringify({action,...data})});
 return handler(req);
};
let res=await api('r5',{op:'customer_workspace',data:{customer_id:cid}});
assert.equal(res.status,200,await res.clone().text());const reply=await res.json();assert.deepEqual(reply.result,ws);assert.equal(calls[0].p_action,'customer_workspace');assert.deepEqual(calls[0].p_data,{customer_id:cid});
const bridge=vm.runInNewContext(js.slice(js.indexOf('function roleInfo('),js.indexOf('// Attach horizontal mouse-drag'))+js.slice(js.indexOf('function r62AssignmentSummary'),js.indexOf('function prepareCustomerWorkspace'))+';({configure,readAssignmentSummary})');
bridge.configure({getUser:()=>role,api:async(...args)=>{const res=await api(args[0],args[1]);if(!res.ok)throw Error('API denied');return res.json();}});
assert.equal((await bridge.readAssignmentSummary(cid,pid)).status,'Assigned');
for(const roles of [['RM'],['PRIMARY_DEV'],['MAJOR_DEV'],['CUSTOMER']]){
 role={id:'staff',roles,auditMode:false};const before=calls.length;await assert.rejects(()=>bridge.readAssignmentSummary(cid,pid),/not authorized/);assert.equal(calls.length,before);
}
role={id:'admin',roles:['ADMIN'],auditMode:true};await assert.rejects(()=>bridge.readAssignmentSummary(cid,pid),/not authorized/);
role={id:'rm',roles:['RM'],auditMode:false};
res=await api('r5',{op:'note_add',data:{customer_id:cid,note_text:'Synthetic RM note',note_channel:'RM'}});
assert.equal(res.status,200);
res=await api('r5',{op:'note_add',data:{customer_id:cid,note_text:'Synthetic wrong channel',note_channel:'DEVELOPER'}});
assert.equal(res.status,403);
console.log('PASS R62 review: actual API handler and frontend assignment read bridge, synthetic RPC and current RM note-channel guard. NOT actual PostgreSQL runtime.');

const css=read('crm/crm-r62-compact.css'),index=read('crm/index.html'),fixture=read('tests/r62_browser_review.mjs');
assert.match(css,/r62-call-head>\.approved-icon,#coreBody \.r62-call-head>\.approved-icon>svg\s*\{\s*width:16px!important;height:16px!important/);
assert.match(css,/grid-template-columns:30px minmax\(0,1fr\) minmax\(0,max-content\) 20px!important/);
assert.match(css,/r62-call-head>strong,#coreBody \.r62-call-head>small/);
assert.match(index,/crm-r62-compact\.css\?v=6/);
assert.match(fixture,/call child within header/);
assert.match(fixture,/actual chevron wrapper and SVG fit the track/);
console.log('PASS R62 review: call header track, actual nested chevron, theme ink and cache version source contracts.');

assert.match(css,/r62-assign-filter>button\[aria-pressed=true\]\s*\{\s*background:#273d76!important/);
assert.match(fixture,/popup closure settles; backdrop no longer blocks underlying controls/);
assert.match(fixture,/assignment filter text contrast >= 4.5:1/);
console.log('PASS R62 visual follow-up: selected filter contrast and settled popup diagnostics source contracts.');
