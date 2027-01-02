import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-r62-compact.css','utf8');
const shell=fs.readFileSync('crm/crm-adaptive-shell.js','utf8'),r4=fs.readFileSync('crm/r4-payment-panel.js','utf8'),r7=fs.readFileSync('crm/crm-support-v118.js','utf8');
const part=(a,b)=>js.slice(js.indexOf(a),js.indexOf(b,js.indexOf(a)));
const state=vm.runInNewContext(part('function r62CallStageState','function drawLeadRecord')+';r62CallStageState');
const ts='2027-01-02T01:00:00Z',call=(status,follow_up_required)=>({status,timestamp:ts,follow_up_required});
assert.equal(state({},'first_call'),'Pending');
assert.equal(state({},'reminder_1'),'Locked');
assert.equal(state({first_call:call('CNR (Call not received)')},'reminder_1'),'Pending');
for(const status of ['CONVERTED','NOT INTRESTED','IN (Invalid number)'])assert.equal(state({first_call:call(status)},'reminder_1'),'Stopped');
assert.equal(state({first_call:call('INTRESTED',true)},'reminder_1'),'Pending');
assert.equal(state({first_call:call('INTRESTED',false)},'reminder_1'),'Stopped');
assert.equal(state({first_call:call('INTRESTED')},'reminder_1'),'Review');
assert.equal(state({reminder_1:call('CONVERTED')},'first_call'),'Review');
assert.equal(state({first_call:call('CNR (Call not received)'),reminder_1:call('SO (Switched off)')},'reminder_2'),'Pending');
assert.equal(state({first_call:call('CNR (Call not received)'),reminder_1:call('SO (Switched off)')},'reminder_3'),'Locked');
assert.equal(state({first_call:call('CONVERTED'),reminder_1:call('SO (Switched off)')},'reminder_1'),'Recorded');
assert.equal(state({first_call:call(''),reminder_1:call('SO (Switched off)')},'first_call'),'Cleared');
assert.equal(state({first_call:call('')},'reminder_1'),'Locked');
assert.match(js,/Save corrected result/);
assert.match(js,/Clear saved result/);
assert.match(js,/Previous result:/);
const weeks=vm.runInNewContext(part('function r42WeekOptions','function r42ListUpdate')+';r42WeekOptions');
assert.equal(weeks('2027-02').length,4);
assert.equal(weeks('2027-01').length,5);
assert.equal(weeks('2027-05').length,6);
class N{
 constructor(tag,text='',cls=''){this.tag=tag;this.textContent=text;this.className=cls;this.children=[];this.attrs={};this.dataset={};}
 append(...n){this.children.push(...n);} setAttribute(k,v){this.attrs[k]=v;}
}
const calls=[],ctx=vm.createContext({el:(...args)=>new N(...args),readButton:(t,fn)=>Object.assign(new N('button',t),{fn}),approvedIcon:n=>new N('icon',n),r36Icon:(n,t)=>new N('icon',n,t),r42WeekOptions:weeks,monthlyLabel:m=>m,monthlyStatusBadge:s=>new N('badge',s),roleExecPrimary:()=>true,editable:()=>true,accountView:null,currentMonth:()=>'2027-02',navAnchor:(n,k)=>{n.key=k;return n},window:{daServiceIdentity:{badge:l=>new N('logo',l),businessBadge:b=>new N('business-icon',b)}},openWeeklyMonth:(c,m)=>calls.push([c.campaign_id,m])});
vm.runInContext(part('function r62StatusGlyph','function r42MonitorItem'),ctx);
ctx.rows=[{campaign_id:'A',customer:'Customer',business:'School',campaign:'Campaign',platform:'META',week_start:'2027-01-04',range_start:'2027-01-04',range_end:'2027-01-10',report_status:'Pending'},{campaign_id:'A',customer:'Customer',business:'School',campaign:'Campaign',platform:'META',week_start:'2027-01-11',range_start:'2027-01-11',range_end:'2027-01-17',report_status:'Overdue'}];ctx.calls=calls;
const group=vm.runInContext("r62ReportGroup('weekly',rows,{month:'2027-01'},r=>calls.push(r.week_start),false)",ctx);
assert.equal(group.children.length,2);assert.equal(group.children[1].children.length,2);assert.equal(group.children[1].dataset.periodKind,"weekly");assert.equal(group.children[1].dataset.periodCount,"2");
assert.match(group.children[1].children[0].attrs['aria-label'],/W2.*2027-01-04.*Pending/);
assert.match(group.children[1].children[1].attrs['aria-label'],/W3.*Overdue/);
group.children[1].children[1].fn();assert.equal(calls[0],'2027-01-11');
assert.match(js,/JSON\.stringify\(\[c\.campaign_id,c\.customer,c\.business,c\.platform\]\)/);
assert.match(js,/r62WhatsApp\(l\)/);assert.match(js,/https:\/\/wa\.me\//);
assert.match(js,/note_only:true/);assert.match(js,/follow_up_required:v\.continue==='yes'/);
assert.match(js,/r62IntakeForm\(intake\)/);assert.match(js,/Payment breakdown/);
assert.match(r7,/Management attention/);assert.match(r7,/r62UpcomingPayments\(type,state\)/);
assert.match(shell,/i\+=3/);assert.match(shell,/state\.offset\+12/);assert.match(r4,/String\(x\.project_id\)===String\(projectId\)/);
const assign=vm.runInNewContext(r4.slice(r4.indexOf('function r62AssignmentSummary'),r4.indexOf('async function readAssignmentSummary'))+';r62AssignmentSummary');
const svc=(project_id,extra={})=>({project_id,category:'PRIMARY',state:'ACTIVE',advance_verified:true,...extra});
const dev={assignee_id:'dev',name:'Dev',account_state:'ACTIVE'},rm={rm_user_id:'rm',name:'RM',account_state:'ACTIVE'};
assert.equal(assign({services:[svc('P',{assigned_dev:dev}),svc('Q')],common_rm:rm},'P').status,'Assigned');
assert.equal(assign({services:[svc('P',{assigned_dev:dev}),svc(null)],common_rm:rm},'P').status,'Unavailable');
assert.equal(assign({services:[svc('Q')]},'P'),null);
assert.equal(assign({services:[svc('P',{advance_verified:false})]},'P').status,'Blocked');
assert.equal(assign({services:[svc('P')]},'P').status,'Unassigned');
assert.equal(assign({services:[svc('P',{assigned_dev:{...dev,account_state:'INACTIVE'}})],common_rm:rm},'P').status,'Unavailable');

assert.match(css,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);assert.match(css,/r62-assignment-row/);
console.log('PASS R62 candidate: pure call state cases, 4/5/6 week calendar, grouped period labels and navigation, source contracts. No database, browser/device or production validation.');
