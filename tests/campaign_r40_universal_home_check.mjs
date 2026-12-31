import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm-adaptive-shell.js','utf8'),crm=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-r36-report-layout.css','utf8'),homeCSS=fs.readFileSync('crm/crm-adaptive-shell.css','utf8'),html=fs.readFileSync('crm/index.html','utf8'),icons=fs.readFileSync('crm/crm-reference-icons.js','utf8');
const helper=js.slice(js.indexOf('function daR40RolePlan('),js.indexOf('\ndaShellInstall();'));
const roles=[
 [['SUPER_ADMIN'],['Active Customers','Campaign Management','Primary projects','Campaign Performance Reports','Payment History','Project Monitoring','Developer Lead Entry Monitoring','Upcoming Payments','Payment Analytics']],
 [['ADMIN'],['Active Customers','Campaign Management','Primary projects','Campaign Performance Reports','Payment History','Project Monitoring','Developer Lead Entry Monitoring','Upcoming Payments']],
 [['RM'],['Active Customers','Campaign Management','Monthly Primary Projects','Campaign Performance Reports','Customer Leads','Follow-up Monitoring','Payment History','Project Monitoring','Developer Lead Entry Monitoring','Upcoming Payments','Payment Analytics']],
 [['PRIMARY_DEV'],['Primary Project','Campaign Management','Customer Leads','Campaign Performance Reports','Daily Lead Entry','Metrics Overview','My Performance','Follow-up Monitoring','Project Monitoring','Payment History']],
 [['MAJOR_DEV'],['Major Project','Project Monitoring','My Performance','Payment History','Customer Support','Notifications']],
 [['PRIMARY_DEV','MAJOR_DEV'],['Primary Project','Major Project','Campaign Management','Campaign Performance Reports','Customer Leads','Daily Lead Entry','My Performance','Project Monitoring','Payment History']],
 [['CUSTOMER'],['My Services','My Leads','My Performance Scoreboard','Payment History','My Follow-ups','Customer Support','Project Monitoring','Notifications']]
];
const plan=vm.runInNewContext(helper+';daR40RolePlan');
for(const [rs,names] of roles){
 const actions=new Map(names.map(name=>[name,{v117Invoke(){}}]));const p=plan(rs,actions);
 assert.equal(p.top.length,4);assert.equal(p.primary.length,2);assert.equal(p.secondary.length,2);assert.ok(p.attention.length<=3);
 for(const x of [...p.top,...p.primary,...p.secondary,...p.attention])assert.ok(actions.has(x.name));
 if(rs.includes('CUSTOMER'))assert.ok(!p.top.some(x=>x.name==='Campaign Management'));
 actions.get(names[0]).disabled=true;const limited=plan(rs,actions);assert.ok(![...limited.top,...limited.primary,...limited.secondary,...limited.attention].some(x=>x.name===names[0]));
}
assert.equal(plan(['CUSTOMER'],new Map()).top.length,0);
assert.equal(plan(['MAJOR_DEV'],new Map([['Major Project',{v117Invoke(){}}]])).top.length,1);
class N{constructor(tag,text='',cls=''){this.tag=tag;this.textContent=text;this.className=cls;this.dataset={};this.children=[];this.attrs={};this.isConnected=true;this.handlers={};} append(...n){this.children.push(...n);}setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,v){this.handlers[k]=v;}querySelector(){return null;}}
const el=(...a)=>new N(...a);
const actions=new Map(roles[6][1].map(name=>[name,{v117Invoke(){called.push(name)}}]));
let called=[];const root=el('div'),frame={key:'dashboard'},actor={roles:['CUSTOMER']},scope={actions};
const c=vm.createContext({el,me:actor,navCurrent:frame,accountView:null,auditMode:false,v116Workspace:scope,v116Scope:()=>true,stopDashboardPreview(){},stopDashboardTabs(){},dashboardPreview:null,renderedDashboardFrame:null,dashboardRevision:1,AbortController,document:{documentElement:{dataset:{}}},$:()=>root,replaceTableContent:(r,n)=>r.append(n),readButton:(t,fn)=>Object.assign(el('button',t),{fn}),daShellAction:(t,i,tone,fn)=>Object.assign(el('button',t),{fn}),daShellMetricInvoke:(n,i,fn,valid)=>valid()?fn():undefined,readNavigation:null,istDate:()=>'',r3fWarmMenuViews(){},canOverview:()=>false});
await vm.runInContext(helper+';daR40RoleHomeDashboard()',c);
const h=root.children[0],stats=h.children[0].children[0];assert.equal(stats.children.length,4);stats.children[0].fn();assert.deepEqual(called,['My Services']);
c.v116Workspace={actions};stats.children[1].fn();assert.deepEqual(called,['My Services']);assert.ok(frame.dashboardSnapshot.summaryReady);
const editor=crm.slice(crm.indexOf('function r39ReportTools('),crm.indexOf('async function openWeeklyEditor'));
const ec=vm.createContext({el,r36Icon:()=>el('span'),r36Copy:()=>el('span'),approvedIcon:()=>el('span')});
const tools=vm.runInContext(editor+';r39ReportTools',ec);
for(const meta of [false,true]){const host=el('div'),manual=el('form'),columns=el('div'),csv=meta?el('div'):null;const t=tools(host,manual,csv,columns);assert.ok(manual.hidden&&columns.hidden&&(!csv||csv.hidden));const rail=host.children[0];assert.equal(rail.children.length,meta?3:2);rail.children[0].handlers.click();assert.equal(manual.hidden,false);t.select('columns');assert.equal(columns.hidden,false);assert.equal(manual.hidden,true);}
assert.ok(icons.includes('"columns-3"'));assert.ok(crm.includes("'columns-3',columns"));
assert.ok(crm.includes("daShellUnified()&&v116Scope())return daR40RoleHomeDashboard()"));assert.ok(crm.includes("f.append(note,model.inputs,derived,submit)"));
assert.ok(css.includes('.r40-derived-values'));assert.ok(css.includes('scroll-margin-bottom:calc(var(--da-shell-dock-bottom'));assert.ok(css.includes('dialog.r40-source-dialog'));
assert.ok(homeCSS.includes('.da-home-stats[data-count="2"]'));assert.equal((html.match(/-r40-universal/g)||[]).length,4);
console.log('PASS R40: seven role plans, authorized shortcuts, disabled/action scope guards, same Home geometry, initial compact report tools, Meta/Google option visibility, full-width analytics, scoped input/dialog and cache contracts.');
