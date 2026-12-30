import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(p,'utf8');
const js=read('crm/crm-adaptive-shell.js'),css=read('crm/crm-adaptive-shell.css'),html=read('crm/index.html');
assert(html.includes('id="daShellWordmark" class="da-shell-wordmark"'));
assert(css.includes('#daShellWordmark{display:inline-block!important;visibility:visible!important;opacity:1!important'));
assert(css.includes('height:38px!important;min-height:38px!important;max-height:38px!important'));
assert(css.includes('min-height:30px!important;max-height:30px!important;height:30px!important'));
assert(!css.includes('.da-home-attention-card>h2'));
assert(css.includes('.da-home-attention-card{padding:0!important;gap:0!important;border-radius:22px!important'));
assert(css.includes('.da-home-attention-card .da-home-attention{border:0!important'));
assert(!js.includes('Total verified payments')&&!js.includes('Verified payment collection')&&!js.includes('View payments ↗'));
assert(!js.includes("campaigns('summary'"));
function node(tag,text='',cls=''){
 return {tag,textContent:text,className:cls,id:'',dataset:{},attrs:{},children:[],isConnected:true,
 classList:{add(c){this.owner.className+=' '+c;},owner:null},
 append(...ns){for(const n of ns){this.children.push(n);if(typeof n==='object')n.parent=this;}},
 setAttribute(k,v){this.attrs[k]=v;},
 querySelector(selector){return walk(this).find(n=>selector.startsWith('.')?n.className?.split(' ').includes(selector.slice(1)):selector.startsWith('#')?n.id===selector.slice(1):n.tag===selector)||null;}};
}
function el(tag,text,cls){const n=node(tag,text,cls);n.classList.owner=n;return n;}
function walk(n){return [n,...(n.children||[]).flatMap(walk)];}
const brand=el('div','','r-brand'),header=el('header');header.append(brand);
const logoCtx={el,dockHeader:header,document:{createTextNode:t=>el('text',t)}};
vm.createContext(logoCtx);
vm.runInContext(js.slice(js.indexOf('function daShellEnsureWordmark'),js.indexOf('function daShellDepart'))+';daShellEnsureWordmark();daShellEnsureWordmark();',logoCtx);
assert.equal(brand.children.length,1);assert.equal(brand.children[0].id,'daShellWordmark');
assert.equal(brand.children[0].children.map(n=>n.textContent).join(''),'DigitalAdBird');
const renderCode=js.slice(js.indexOf('async function daShellHomeDashboard'),js.indexOf('\ndaShellInstall();'));
for(const write of [true,false]){
 let callCount=0;
 const root=el('div'),navCurrent={key:'dashboard'},me={name:'Test'},routes=[];
 const fn=name=>()=>routes.push(name);
 const context={el,me,navCurrent,accountView:null,auditMode:false,renderedDashboardFrame:null,dashboardPreview:null,
  dashboardRevision:1,navEpoch:1,da90Generation:1,readNavigation:null,r3eOverviewRead:null,
  AbortController,document:{documentElement:{dataset:{}}},$:()=>root,
  stopDashboardPreview(){},stopDashboardTabs(){},replaceTableContent:(r,n)=>r.append(n),
  istDate:()=>'',readButton:(t,f)=>Object.assign(el('button',t),{invoke:f}),
  daShellMetricInvoke:(_,i,f,valid)=>valid()?f():null,
  canDailyEntry:()=>false,privileged:()=>write,editable:()=>write,
  daShellAction:(label,icon,tone,f,detail,meta)=>{const b=Object.assign(el('button',label),{invoke:f});if(meta)b.append(el('span',meta,'da-home-meta'));return b;},
  daShellAddCustomer:fn('add'),daShellAssign:fn('assign'),r8ReviewMenu:fn('review'),
  openPaymentOverview:x=>routes.push('payment:'+x),r9CustomerList:fn('customerList'),openCustomerIndex:fn('customerIndex'),r9ProjectsMenu:fn('projects'),openProjectSubset:fn('subset'),
  openLiveCampaignOverview:fn('campaign'),openDailyEntry:fn('daily'),r7Monitor:fn('monitor'),r8List:fn('approval'),
  overviewView:()=>'',readOverviewProjects:async()=>{callCount++;return {complete:true,rows:[]};},
  da89Scope:()=>true,periodTotals:()=>({overdue:1050000}),money:n=>String(n),r3fWarmMenuViews(){}};
 vm.createContext(context);
 await vm.runInContext(renderCode+';daShellHomeDashboard();',context);
 assert.equal(callCount,1);
 const over=root.querySelector('.da-home-overview');
 assert.deepEqual(over.children.map(n=>n.className),['da-home-stats','da-home-quick']);
 const rail=over.querySelector('.da-home-stats'),labels=rail.children.map(n=>n.children[0].textContent);
 assert.deepEqual(labels,write?['Customers','Campaigns','Projects','Approvals']:['Customers','Campaigns','Projects']);
 for(const button of rail.children)button.invoke();
 assert.deepEqual(routes,write?['customerList','campaign','projects','approval']:['customerList','campaign','projects']);
 const tiles=over.querySelector('.da-home-tiles');
 const actions=over.querySelector('.da-home-compact-actions');
 assert.deepEqual(tiles.children.map(n=>n.textContent),write?['Add customer','Assign project']:['Customers','Projects']);
 assert.deepEqual(actions.children.map(n=>n.textContent),write?['Add payment','Review work']:['Payments']);
 assert.equal(root.querySelector('.da-home-attention-card').attrs['aria-label'],'Daily priorities and attention');
 assert.equal(root.querySelector('.da-home-attention-card').children[0].className,'da-home-attention');
 assert.equal(root.querySelector('.da-home-attention-card').children.length,1);
 assert.equal(walk(root).find(n=>n.textContent==='Overdue payments').querySelector('.da-home-meta').textContent,'10500');
 assert(navCurrent.dashboardSnapshot.summaryReady);
}
console.log('PASS: 38px text-only rail, live wordmark fallback, action-first authorized routes, overdue data, heading-free attention card.');
