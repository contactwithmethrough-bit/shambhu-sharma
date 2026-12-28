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
 cancelRouteEntry(){},destroyTablePans(){},resetScrollFeedback(){},stopScrollRestore:null,saveWorkspacePosition(){},syncNav(){},
 browserFrame:()=>({id:n.navCurrent?.id,position:n.navCurrent?.position??0,epoch:1}),
 writeBrowserFrame:(frame,position,push=false)=>{frame.position=position;historyCalls.push({position,push});},
 rememberFrame(){},console
});
vm.runInContext(js.slice(navStart,navEnd),n);
n.navEnter('dashboard',()=>{});n.navCurrent.position=0;
const scope=n.v116Workspace;
const first={scope,group:{name:'Campaign Management'},card:{id:'meta'}};
n.v117Intent={selection:first,consumed:false};n.navEnter('campaigns:meta',()=>{});n.navCurrent.position=1;
assert.equal(n.navStack.length,1);assert.equal(n.navCurrent.v117Root,first);
const second={scope,group:{name:'Campaign Management'},card:{id:'google'}};
n.v117Intent={selection:second,consumed:false};n.navEnter('campaigns:google',()=>{});
assert.equal(n.navStack.length,1);assert.equal(n.navCurrent.position,1);assert.equal(historyCalls.at(-1).push,false);
n.v117Intent=null;n.navEnter('campaign:google:record',()=>{});
assert.equal(n.navStack.length,2);assert.equal(n.navStack.at(-1).v117Root,second);assert.equal(n.navCurrent.v117Root,undefined);
n.navRestoring=true;n.navRestoreFrame=n.navStack.at(-1);n.navCurrent=null;n.navEnter('campaigns:google',()=>{});
assert.equal(n.navCurrent.v117Root,second);
assert.ok(js.includes('v117CloseWorkspace())return'));assert.ok(js.includes("navStack.findLast(f=>f.key==='dashboard')"));
assert.equal(html.split('id="v117ModuleChrome"').length-1,1);
assert.equal(html.split('crm-workspace-v117.css?v=117').length-1,1);
assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
for(const token of ['overflow-x:auto','overflow-wrap:anywhere','min-height:50px','opacity:1','transform:none','margin-top:6px','prefers-reduced-motion'])assert.ok(css.includes(token),token);
console.log('PASS: sibling replacement, detail history, restoring selection, single chrome and compact CSS contract.');
console.log('NOTE: simulated navigation/static layout; live browser, device rendering and deployment not executed.');

// Route-level focus is a view-only state: the current route doesn't fetch again,
 // sibling routes still use the original access-checked dispatcher.
const routeCalls=[],classSet=new Set();
const mkButton=id=>({dataset:{v117Card:id},attrs:{},hidden:false,setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},querySelector(){return null;}});
const db=[mkButton('meta'),mkButton('Meta Ads Live Projects')],deck={dataset:{},children:db};
context.$=id=>id==='workspaceContent'?{classList:{toggle:(k,on)=>on?classSet.add(k):classSet.delete(k)}}:{querySelector:()=>deck};
context.window={daR4Panel:{confirmLeaveDirty:()=>true,animateOptionSelection:n=>routeCalls.push('animate')}};
context.walletSound=()=>{};
context.runRead=(fn,b)=>routeCalls.push('dispatch');
const selection={scope:context.v116Workspace,group:{name:'Campaign Management'},tab:{name:'Meta Ads',cards:[{id:'meta'},{id:'Meta Ads Live Projects'}]},card:{id:'meta'},focused:false};
context.navCurrent={v117Root:selection};
context.v117PaintFocus(selection);
assert.ok(classSet.has('v117-option-list'));assert.equal(db.filter(b=>!b.hidden).length,2);
context.v117Select({currentTarget:db[0]},selection,'Meta Ads','meta');
assert.equal(selection.focused,true);assert.ok(!classSet.has('v117-option-list'));assert.equal(db.filter(b=>!b.hidden).length,1);
assert.deepEqual(routeCalls,['animate'],'same option requires no dispatch');
assert.equal(context.v117FocusBack(),true);assert.equal(selection.focused,false);assert.ok(classSet.has('v117-option-list'));assert.equal(context.v117FocusBack(),false);
context.v117Select({currentTarget:db[1]},selection,'Meta Ads','Meta Ads Live Projects');
assert.equal(routeCalls.at(-1),'dispatch');
assert.equal(context.v117CanFocus({...selection,tab:{name:'Meta Ads',cards:[{id:'meta'}]}}),false);
assert.equal(context.v117CanFocus({...selection,group:{name:'Customers & Projects'},tab:{name:'Customers',cards:[{id:'a'},{id:'b'}]}}),false);
console.log('PASS: module list/detail, no duplicate current-route dispatch, sibling dispatch, Back and direct single-route behavior.');
