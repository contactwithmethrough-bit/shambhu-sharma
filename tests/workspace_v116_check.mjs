import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8');
const html=fs.readFileSync('crm/index.html','utf8');
const css=fs.readFileSync('crm/crm-workspace-v116.css','utf8');
const slice=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i);assert.ok(i>=0&&j>i,a);return js.slice(i,j);};
class Element {
 constructor(tag,text='',cls=''){this.tagName=tag.toUpperCase();this.textContent=text;this.className=cls;this.dataset={};this.children=[];this.attrs={};this.events={};this.classList={add:(c)=>{this.className+=" "+c;}};}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 setAttribute(k,v){this.attrs[k]=v;}
 removeAttribute(k){delete this.attrs[k];}
 addEventListener(n,fn){(this.events[n]??=[]).push(fn);}
 querySelectorAll(q){if(q.startsWith('button'))return this.children.filter(x=>x.tagName==='BUTTON'&&(!q.includes('[data-menu]')||x.dataset.menu));return [];}
 querySelector(q){return this.children.find(x=>q==='.v116-label'&&x.className==='v116-label')||null;}
 matches(q){return q==='.da77-theme'&&this.className==='da77-theme';}
 contains(x){return this.children.includes(x);}
 click(){for(const fn of this.events.click||[])fn({isTrusted:false,stopPropagation(){}});}
}
const menu=new Element('nav'),coreBody=new Element('div'),dockPanel=new Element('div');
const calls=[];
const sandbox=vm.createContext({console,menu,coreBody,dockPanel,navIcons:{},r539DesktopActive:false,r539Open:true,navCurrent:null,viewState:{},
 me:null,accountView:null,auditMode:false,r3fPrioritizeMenu(){},syncMenu(){},walletSound(){},dockMore(){},
 el:(...a)=>new Element(...a),uiIcon:(n,c)=>new Element('span','',c),$:id=>id==='menu'?menu:coreBody,
 navEnter:(key,restore)=>{sandbox.navCurrent={key,restore};},show(){},replaceTableContent:(root,...nodes)=>root.replaceChildren(...nodes),
 openCustomerIndex:()=>calls.push('Active Customers'),openProjectSubset:()=>calls.push('Primary projects'),openLiveCampaignOverview:()=>calls.push('Live campaigns'),
 canOverview:()=>sandbox.me.roles.some(r=>['SUPER_ADMIN','ADMIN','RM'].includes(r)),walletSoundSetting:null});
const make=(text,fn)=>{const b=new Element('button',text);b.v117Invoke=fn;b.addEventListener('click',fn);return b;};
sandbox.readButton=make;sandbox.window={daR4Panel:{optionBadge:()=>new Element("span")}};sandbox.wsOpenMyProfile=()=>calls.push("My profile");sandbox.v117Open=(name,tab,card)=>{const chosen=vm.runInContext("v116Workspace",sandbox);const group=chosen.groups.find(g=>g.name===name);const t=sandbox.v117Tabs(group,chosen.actions).find(t=>t.name===tab);return chosen.actions.get(t.cards.find(x=>x.id===card).authority).v117Invoke();};
vm.runInContext(slice("function v117Tabs(","function v117Choose("),sandbox);
vm.runInContext(slice('let v116Workspace=null;', 'function syncMenu()'),sandbox);
const base=['Dashboard','Change Password'];
const money=['Payment History','Payment Analytics'];
const common=['Monthly Primary Projects','Major Projects','Meta Ads Live Projects','Google Ads Live Projects','Project Continuity'];
const marketing=['Campaign Management','Campaign Performance Reports','Weekly & Monthly Reports (legacy)','Customer Leads','Customer Scoreboard','Follow-up Monitoring'];
const admin=['Team','Developer & RM Directories','User Management','Customer Login Linking'];
const cases=[
 ['SUPER_ADMIN',[...base,...money,...common,...marketing,...admin,'Customers','Developer Lead Entry Monitoring'],7],
 ['ADMIN',[...base,...money,...common,...marketing,...admin,'Developer Lead Entry Monitoring'],7],
 ['RM',[...base,...money,...common,...marketing,'Developer Lead Entry Monitoring'],6],
 ['PRIMARY_DEV',[...base,'Payment History','Primary Project',...marketing,'Daily Lead Entry'],6],
 ['MAJOR_DEV',[...base,'Payment History','Major Project'],4],
 ['BOTH',[...base,'Payment History','Primary Project','Major Project',...marketing,'Daily Lead Entry'],6],
 ['CUSTOMER',[...base,'Payment History','My Services','My Leads','My Follow-ups','My Performance Scoreboard'],5]
];
for(const [role,labels,count] of cases){
 sandbox.me={roles:role==='BOTH'?['PRIMARY_DEV','MAJOR_DEV']:[role]};
 const originals=labels.map(label=>make(label,()=>calls.push(label)));
 menu.replaceChildren(...originals);
 sandbox.v116BuildWorkspace();
 const groups=vm.runInContext('v116Workspace.groups',sandbox);
 assert.equal(groups.length,count,role);
 const mapped=groups.flatMap(g=>g.items);
 assert.equal(new Set(mapped).size,mapped.length,role+' duplicate route');
 for(const label of labels)assert.ok(mapped.includes(label),role+' lost '+label);
 const management=sandbox.canOverview();
 for(const label of ['Active Customers','Primary projects','Live campaigns'])assert.equal(mapped.includes(label),management);
 assert.equal(mapped.includes('Customers'),role==='SUPER_ADMIN');
 assert.equal(mapped.includes('Team'),['SUPER_ADMIN','ADMIN'].includes(role));
 const payments=groups.find(g=>g.name===(management?'Payments & Billing':'Payment History'));
 assert.equal(payments.direct,!management);
 assert.equal(sandbox.v116GroupFor('Payment History','list:payment:'),payments.name);
 for(const group of groups.filter(g=>!g.direct)){
  const top=menu.children.find(b=>b.dataset.menu===group.name);
  top.click();
  assert.equal(sandbox.navCurrent.key,'workspace-module:'+group.name);
  const rows=coreBody.children[0].children[1].children.flatMap(g=>g.children);
  if(group.name==='Account & Settings'){assert.ok(rows.length>=1);continue;}
  const tabs=sandbox.v117Tabs(group,vm.runInContext('v116Workspace.actions',sandbox));
  assert.equal(rows.length,tabs.length);
  for(const [i,t] of tabs.entries()){
   top.click();const row=coreBody.children[0].children[1].children.flatMap(g=>g.children)[i];const before=calls.length;row.click();
   if(t.cards.length>1&&!(group.name==='Customers & Projects'&&['Customers','Primary','Major','Monitoring'].includes(t.name))){
    assert.equal(sandbox.navCurrent.key,'workspace-module:'+group.name+':'+t.name);
    const items=coreBody.children[0].children[1].children.flatMap(g=>g.children);
    assert.equal(items.length,t.cards.length);
    items[0].click();assert.equal(calls.at(-1),t.cards[0].authority);
   }else{assert.equal(calls.length,before+1);assert.equal(calls.at(-1),t.cards[0].authority);}
  }
 }
 console.log('PASS:',role,count,'workspace groups, original dispatch and scope');
}
// Stale cards cannot be replayed in another signed-in account.
sandbox.v116Open("My Leads");const stale=coreBody.children[0].children[1].children[0].children[0],before=calls.length;
sandbox.me={roles:['CUSTOMER']};stale.click();assert.equal(calls.length,before);
sandbox.me={roles:['SUPER_ADMIN']};sandbox.auditMode=true;
menu.replaceChildren(make('Dashboard',()=>{}),make('Payment History',()=>{}));
sandbox.v116BuildWorkspace();
const a=vm.runInContext('v116Workspace.groups.find(x=>x.name==="Account & Settings")',sandbox);
assert.equal(a.items.includes('Change Password'),false);
sandbox.v116Open('Account & Settings');assert.equal(coreBody.children[0].children[1].children.length,0);
// Actual utility nodes, including the Theme icon, reuse their own action. Hidden audit control never rendered.
const theme=make('◐Theme',()=>calls.push('Theme'));theme.className='da77-theme';
const audit=make('Audit Mode',()=>calls.push('Audit Mode'));audit.hidden=true;
dockPanel.replaceChildren(theme,audit);sandbox.v116Open('Account & Settings');
const utility=coreBody.children[0].children[1].children.flatMap(g=>g.children);
assert.equal(utility.length,1);utility[0].click();assert.equal(calls.at(-1),'Theme');
assert.match(js,/source\.dataset\.v116Group\|\|/);
assert.match(js,/readButton\('Payment History',\(\)=>openCore\('rm','Payment History',null,true\)\)/);
assert.match(js,/readButton\('Payment History',\(\)=>openCore\('scoped_payment','Payment History',null,true\)\)/);
assert.ok(js.includes("['Active','Active Customers',data.active]")&&js.includes("['Total','Total Customers',data.groups]")&&js.includes("cpReviewMountDeck(host,entries,state.customers"));
assert.match(js,/rows\.filter\(p=>p\.state==='OPERATIONAL'\)/);
assert.match(js,/v116Workspace=null;readNavigation/);
for(const asset of ['crm.js?v=workspace-119','crm-workspace-v116.css?v=116','crm-futuristic-motion.js?v=26-workspace','crm-wallet-compact-v3.css?v=115'])assert.equal(html.split(asset).length-1,1);
const urls=[...html.matchAll(/(?:src|href)="(\.\/[^"?]+)\?[^"]*"/g)].map(m=>m[1]).filter(x=>/\.(css|js)$/.test(x));
assert.equal(new Set(urls).size,urls.length,'duplicate asset tags');
assert.equal((css.match(/\{/g)||[]).length,(css.match(/\}/g)||[]).length);
for(const rule of ['minmax(0,1fr)','min-width:0!important','height:auto!important','overflow-wrap:anywhere!important','transform:none!important','opacity:1!important'])assert.ok(css.includes(rule),rule);
console.log('PASS: stale account protection, hidden utilities, active customer classification, cache tags, compact wrapping rules.');
console.log('NOTE: Mock navigation and static CSS checks only; real-browser layout and live role smoke tests remain necessary.');
