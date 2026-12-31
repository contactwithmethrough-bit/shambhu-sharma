import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const js=fs.readFileSync('crm/crm.js','utf8'),html=fs.readFileSync('crm/index.html','utf8'),css=fs.readFileSync('crm/crm-workspace-v117.css','utf8');
const start=js.indexOf('let v117Intent='),end=js.indexOf('let v116Workspace=null;',start);
const planStart=js.indexOf('function v116Plan('),planEnd=js.indexOf('function v116Scope()',planStart);
const calls=[];
const context=vm.createContext({
 v116Workspace:null,navCurrent:null,navRestoring:false,readNavigation:null,da89Views:new Map(),
 v116Scope:()=>true,da89Scope:entry=>entry.valid,
 navEnter:(key,restore)=>{context.navCurrent={key,restore};calls.push('restore:'+key);},
 da89RestoreCore:()=>true,
 openMonthlyReports:async()=>calls.push('monthly'),openWeeklyReports:async()=>calls.push('weekly'),openCampaigns:async view=>calls.push(view),
});
vm.runInContext(js.slice(start,end)+js.slice(planStart,planEnd),context);
const common=['Dashboard','Change Password','Payment History'];
const marketing=['Campaign Management','Campaign Performance Reports','Weekly & Monthly Reports (legacy)','Customer Leads','Customer Scoreboard','Follow-up Monitoring'];
const cases=[
 ['SUPER_ADMIN',true,false,[...common,...marketing,'Customers','Active Customers','Primary projects','Monthly Primary Projects','Major Projects','Project Continuity','Customer Login Linking','Payment Analytics','Meta Ads Live Projects','Google Ads Live Projects','Live campaigns','Team','Developer & RM Directories','User Management','Developer Lead Entry Monitoring']],
 ['ADMIN',true,false,[...common,...marketing,'Active Customers','Primary projects','Monthly Primary Projects','Major Projects','Project Continuity','Customer Login Linking','Payment Analytics','Meta Ads Live Projects','Google Ads Live Projects','Live campaigns','Team','Developer & RM Directories','User Management','Developer Lead Entry Monitoring']],
 ['RM',true,false,[...common,...marketing,'Active Customers','Primary projects','Monthly Primary Projects','Major Projects','Project Continuity','Payment Analytics','Meta Ads Live Projects','Google Ads Live Projects','Live campaigns','Developer Lead Entry Monitoring']],
 ['PRIMARY_DEV',false,false,[...common,...marketing,'Primary Project','Daily Lead Entry']],
 ['MAJOR_DEV',false,false,[...common,'Major Project']],
 ['BOTH',false,false,[...common,...marketing,'Primary Project','Major Project','Daily Lead Entry']],
 ['CUSTOMER',false,true,[...common,'My Services','My Leads','My Follow-ups','My Performance Scoreboard']]
];
for(const [role,management,customer,labels] of cases){
 const actions=new Map(labels.map(label=>[label,{v117Invoke:async()=>calls.push(label)}]));
 const groups=context.v116Plan(labels,management,customer);
 context.v116Workspace={groups,actions};
 for(const group of groups.filter(g=>!g.direct&&g.name!=='Account & Settings')){
  const tabs=context.v117Tabs(group,actions),cards=tabs.flatMap(t=>t.cards);
  assert.equal(new Set(cards.map(c=>c.id)).size,cards.length,role+' duplicate card');
  for(const c of cards)assert.ok(actions.has(c.authority),role+' unauthorized '+c.id);
  for(const label of group.items){
   if(label==='Live campaigns'){assert.ok(cards.some(c=>c.view==='meta')&&cards.some(c=>c.view==='google'));continue;}
   assert.ok(cards.some(c=>c.authority===label),role+' lost '+label);
  }
  for(const t of tabs)for(const c of t.cards){
   context.navCurrent=null;calls.length=0;
   await context.v117Open(group.name,t.name,c.id);
   assert.equal(calls.length,1,role+' dispatch '+c.id);
   assert.equal(calls[0],c.view||c.authority);
  }
 }
 console.log('PASS:',role,'all grouped routes access-checked and dispatched');
}
// Real navEnter replacement logic with minimal browser/history stubs.
const navStart=js.indexOf('function navEnter('),navEnd=js.indexOf('async function restoreNavFrame',navStart);
const historyCalls=[];
const n=vm.createContext({
 v117Intent:null,v116Workspace:{},navCurrent:null,navStack:[],navRestoring:false,navReturning:false,navRestoreFrame:null,navSequence:0,navQueued:null,navPushRoot:false,navEpoch:1,
 stopDashboardPreview(){},leadSummaryRequest:null,swStopPaymentReads(){},clearGlobal(){},$:()=>({scrollTop:0,reset(){}}),
 window:{},daR27RestoreFrom:null,daR27Snapshot:()=>({}),daR27Arm(){},cancelRouteEntry(){},destroyTablePans(){},resetScrollFeedback(){},stopScrollRestore:null,saveWorkspacePosition(){},syncNav(){},
 browserFrame:()=>n.browser||null,
 writeBrowserFrame:(frame,position,push=false)=>{frame.position=position;n.browser={id:frame.id,position,epoch:1};historyCalls.push({position,push});},
 rememberFrame(){},da89Views:new Map(),console
});
vm.runInContext(js.slice(navStart,navEnd),n);
n.navEnter('dashboard',()=>{});
n.navEnter('workspace-home',()=>{});
n.navEnter('workspace-module:Campaign Management',()=>{});
const scope=n.v116Workspace;
const first={scope,group:{name:'Campaign Management'},card:{id:'meta'}};
n.v117Intent={selection:first,consumed:false};n.navEnter('campaigns:meta',()=>{});
assert.equal(n.navStack.at(-1).key,'workspace-module:Campaign Management');assert.equal(n.navCurrent.v117Root,first);assert.equal(n.navCurrent.position,3);
n.v117Intent=null;n.navEnter('campaign:meta:record',()=>{});
assert.equal(n.navStack.at(-1).key,'campaigns:meta');
n.navEnter('project:payment::1',()=>{});
const root=n.navCurrent;root.wsLocal={tab:'menu'};
n.navEnter(root.key,root.restore,false,true);const tab=n.navCurrent;tab.wsLocal={tab:'customer'};
n.navEnter(root.key,root.restore,false,true);const detail=n.navCurrent;detail.wsLocal={tab:'customer',entry:'contact'};
assert.notEqual(root.id,tab.id);assert.notEqual(tab.id,detail.id);assert.equal(n.navStack.at(-1),tab);assert.equal(n.navStack.at(-2),root);
assert.equal(detail.position,tab.position+1);
n.navRestoring=true;n.navRestoreFrame=tab;n.navCurrent=null;n.navEnter(tab.key,tab.restore);
assert.equal(n.navCurrent,tab);assert.equal(n.navCurrent.wsLocal.tab,'customer');
n.navRestoring=false;n.navRestoreFrame=null;n.navEnter('weekly-reports',()=>{});
const reports=n.navCurrent,historyCount=historyCalls.length,parentCount=n.navStack.length;
for(let i=0;i<12;i++){n.navEnter(i%2?'weekly-reports':'monthly-reports',()=>{});assert.equal(n.navCurrent,reports);assert.equal(n.navStack.length,parentCount);assert.equal(historyCalls.length,historyCount);}
n.navEnter('monthly-reports',()=>{});n.navEnter('monthly-editor:1',()=>{});assert.equal(n.navStack.at(-1),reports);assert.equal(reports.key,'monthly-reports');
assert.ok(js.includes('const parent=navStack.at(-1)'));
assert.equal(html.split('id="v117ModuleChrome"').length-1,1);
assert.equal(html.split('crm-workspace-v117.css?v=117').length-1,1);
assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
for(const token of ['overflow-x:auto','overflow-wrap:anywhere','min-height:50px','opacity:1','transform:none','margin-top:6px','prefers-reduced-motion'])assert.ok(css.includes(token),token);
console.log('PASS: independent route history, restoring selection, single chrome and compact CSS contract.');
console.log('NOTE: simulated navigation/static layout; live browser, device rendering and deployment not executed.');

assert.ok(js.includes('host.replaceChildren(hero)'));
assert.ok(js.includes("sidebar.hidden=name!=='menu'"));
console.log('PASS: distinct module, tab and detail history; nearest-parent Back; no selection strip on leaf.');
