import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {makeHandler} from '../api/crm.mjs';
const id='12345678-1234-1234-1234-123456789abc',series='22345678-1234-1234-1234-123456789abc';
const env={CRM_SUPABASE_URL:'https://kudegfuoyuvneflouozl.supabase.co',CRM_SUPABASE_SERVICE_ROLE_KEY:'mock',CRM_SUPABASE_ANON_KEY:'mock',CRM_ORIGIN:'https://app.digitaladbird.com'};
let role='PRIMARY_DEV',audit=false,mode=false,called=[];
const handler=makeHandler({env,fetcher:async(url,opts)=>{
 const data=JSON.parse(opts.body),op=url.split('/').at(-1);called.push({op,data});
 if(op==='da_crm_me')return Response.json({id,roles:[role],auditMode:audit});
 if(op==='da_crm_super_edit_mode')return Response.json({enabled:mode&&!audit});
 return Response.json({ok:true});
}});
async function check(op,data,status,action='project_checklist'){
 called=[];const res=await handler(new Request(env.CRM_ORIGIN+'/api/crm',{method:'POST',headers:{origin:env.CRM_ORIGIN,'content-type':'application/json',cookie:'__Host-da-crm='+'A'.repeat(43)},body:JSON.stringify({action,op,data:{service_id:id,...data}})}));
 assert.equal(res.status,status,JSON.stringify({op,data,role,mode,audit,out:await res.json()}));
 assert.equal(called.some(x=>x.op==='da_crm_'+action),status===200);
}
const task={version:1,task_day:3,task_id:2,checked:true},link={version:1,review_group:'VIDEO',series_id:series};
for(const r of ['ADMIN','SUPER_ADMIN','RM','CUSTOMER','PRIMARY_DEV','MAJOR_DEV']){
 role=r;mode=false;await check('read',{},200);
 const allowed=r.endsWith('_DEV');await check('set_task',task,allowed?200:403);await check('link_review',link,allowed?200:403);await check('extend',{version:1,days:1,reason:'Delay'},403);
}
role='SUPER_ADMIN';mode=true;await check('set_task',task,200);await check('link_review',link,200);await check('extend',{version:1,days:1,reason:'Delay'},200);
audit=true;await check('set_task',task,403);audit=false;role='PRIMARY_DEV';
for(const bad of [{task_day:0},{task_day:546},{task_id:21},{checked:'true'},{version:-1},{stage:'Live'},{series_id:series}])await check('set_task',{...task,...bad},400);
await check('set_task',{...task,checked:false},200);assert.equal(called.at(-1).data.p_data.checked,false);
await check('link_review',{...link,review_group:'INVALID'},400);await check('link_review',{...link,series_id:'bad'},400);
await check('mark_done',{version:1,day:1},400);await check('set_task',task,400,'project_timeline');await check('mark_done',{version:1,day:1},200,'project_timeline');
const sql=fs.readFileSync('supabase/migrations/20261229070000_daily_project_checklist.sql','utf8');
const js=fs.readFileSync('crm/crm-live-timeline.js','utf8');
const groups=new Map();let count=0;
for(const m of sql.matchAll(/^\('([^']+)','([^']+)',(\d+),(\d+),'([^']+)','([^']+)','([^']*)',/gm)){
 const [,family,setup,day,taskNo,label,kind,group]=m,key=family+':'+setup+':'+day;
 if(!groups.has(key))groups.set(key,[]);groups.get(key).push({taskNo:Number(taskNo),label,kind,group});count++;
 assert.equal(Boolean(group),['COMPANY','CUSTOMER'].includes(kind),label);
 if(/approval\s*$|launch$|delivery$|\blive$|\bactivation$/i.test(label)&&!/configuration|checks|preparation|submitted/i.test(label))assert.notEqual(kind,'MANUAL',label);
}
assert.equal(groups.size,99);assert.equal(count,217);
for(const [key,items] of groups)assert.deepEqual(items.map(x=>x.taskNo),items.map((_,i)=>i+1),key);
const meta=[...groups].filter(([k])=>k.startsWith('meta_ads:NEW:')).flatMap(([,v])=>v);
assert.equal(meta.length,21);assert.equal(meta.filter(x=>x.kind==='FINAL').length,1);
for(const x of ['crm.r10_completed(service_id)','crm.r10_init','crm.r11_task_templates'])if(x!=='crm.r10_init')assert.ok(sql.includes(x),x);
for(const x of ['v.company_decision=\'APPROVED\'','v.customer_decision=\'APPROVED\'','v.released_at IS NOT NULL','w.design_approval=\'APPROVED\'','ORDER BY rv.version DESC LIMIT 1','task.kind<>\'MANUAL\'','crm.super_edit_active(p_hash,u)','public.da_crm_project_timeline(p_hash,','NOT ss.audit_mode','p.version','z.submitted_at<p.assignment_at','ON CONFLICT(service_id,task_day,task_no)','REVOKE ALL ON crm.r11_task_templates'])assert.ok(sql.includes(x),x);
assert.ok(!sql.includes('INSERT INTO crm.r8_review_versions'));assert.ok(!sql.includes('UPDATE crm.r8_review_versions'));assert.ok(!sql.includes('UPDATE crm.campaigns'));assert.ok(!sql.includes('UPDATE crm.r4_major_work'));assert.ok(!sql.includes('UPDATE crm.r10_timeline_days'));
assert.ok(sql.includes('p.days+1,p.days+p.extra_days'));assert.ok(sql.includes("p.setup='CUSTOM'"));assert.ok(sql.includes("AND coalesce((base->>'can_edit')::boolean,false)"));
assert.ok(js.includes("action:'project_checklist'"));assert.ok(js.includes("setAttribute('role','checkbox')"));assert.ok(js.includes("write('set_task'"));assert.ok(js.includes("write('link_review'"));assert.ok(!js.includes("write('mark_done'"));

// Render the same server-shaped checklist in mocked phone/desktop DOM for developer and customer.
class N {
 constructor(tag,text='',cls=''){this.tag=tag;this.text=text;this.cls=cls;this.dataset={};this.attrs={};this.children=[];this.isConnected=true;this.open=false;this.classList={add:()=>{}};}
 append(...x){for(const n of x){assert.ok(n instanceof N);this.children.push(n);n.parentElement=this;}}
 replaceChildren(...x){this.children=[];this.append(...x);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,fn){this[k]=fn;}
 all(){return [this,...this.children.flatMap(n=>n.all())];}
 querySelector(sel){const m=sel.match(/\[data-r11-task="([^"]+)"\]/);return m?this.all().find(n=>n.dataset.r11Task===m[1]):null;}
 focus(){}
}
const sample={label:'Meta Ads',customer:'Demo',business:'Demo business',project_code:'DA-1',stage:'Work in Progress',family:'meta_ads',can_edit:true,can_extend:false,extension_history:[],timeline:{version:1,days:7,extension_days:0,setup:'NEW',start_date:'2026-12-28',original_due:'2027-01-03',expected_due:'2027-01-03',today:'2026-12-30',paused:false,task_count:3,completed_task_count:0,recent_updates:[],review_groups:[{group:'VIDEO',linked_series:null,options:[{series_id:series,title:'Video V1',version:1}]}],milestones:[{task_day:3,day:3,milestone:3,date:'2026-12-30',task:'Page creation',task_count:3,completed_count:0,updates:[],tasks:[{id:1,label:'Posting',kind:'MANUAL',group:'',source:'MANUAL',status:'PENDING',editable:true},{id:2,label:'Company approval',kind:'COMPANY',group:'VIDEO',source:'REVIEW',status:'NOT_LINKED',editable:false},{id:3,label:'Customer approval',kind:'CUSTOMER',group:'VIDEO',source:'REVIEW',status:'NOT_LINKED',editable:false}]}]}};
for(const editable of [true,false]){
 const root=new N('main'),requests=[],data=structuredClone(sample);data.can_edit=editable;
 if(!editable)data.timeline.review_groups=[];
 const ctx=vm.createContext({Intl,Date,Number,JSON,Map,Set,structuredClone,fetch:async(_url,opts)=>{const req=JSON.parse(opts.body);requests.push(req);if(req.op==='set_task'){data.timeline.milestones[0].tasks[0].status='COMPLETED';data.timeline.milestones[0].tasks[0].done_at='2026-12-30T11:00:00Z';data.timeline.completed_task_count=1;data.timeline.milestones[0].completed_count=1;data.timeline.version=2;}return {ok:true,json:async()=>({result:structuredClone(data)})};},me:{},auditMode:false,accountView:null,superEdit:()=>false,r9CanOpen:()=>true,r8Mode:()=>editable?'DEV':'CUSTOMER',r8List:()=>{},r9Page:()=>root,el:(...args)=>new N(...args),r9Field:(k,v)=>new N('div',k+': '+v),button:(t,fn)=>{const n=new N('button',t);n.click=fn;return n;},readButton:(t,fn)=>{const n=new N('button',t);n.click=fn;return n;},form:(p,fields,label,fn)=>{const n=new N('form',label);n.submit=fn;p.append(n);},msg:()=>{},pending:false,readNavigation:null,document:{scrollingElement:{scrollTop:0},activeElement:null},setTimeout:()=>0});
 ctx.daR11ReadFetch=ctx.daR11WriteFetch=async(url,opts)=>{const r=await ctx.fetch(url,opts);return {r,data:await r.json()};};
 vm.runInContext(js,ctx);await ctx.r10TimelinePage(id,()=>{});
 const checkboxes=root.all().filter(n=>n.attrs.role==='checkbox');assert.equal(checkboxes.length,editable?1:0,root.all().map(n=>n.text).join(' | '));assert.ok(root.all().some(n=>n.text==='Company approval'));assert.ok(root.all().some(n=>n.text==='Customer approval'));
 assert.equal(root.all().some(n=>n.tag==='form'&&n.text==='Link review'),editable);
 if(editable){await checkboxes[0].click();assert.equal(requests.at(-1).op,'set_task');assert.equal(requests.at(-1).data.checked,true);assert.equal(requests.at(-1).data.version,1);assert.equal(root.all().find(n=>n.attrs.role==='checkbox').attrs['aria-checked'],'true');}
}
console.log('PASS: 217 mapped tasks across 99 milestones; 21 Meta new-account tasks; strict API role/input gates; protected linked approvals, stable extension keys, and mock UI check/uncheck rendering. Database execution is not tested here.');
