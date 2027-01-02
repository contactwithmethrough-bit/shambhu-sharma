import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('crm/crm.js','utf8');
const css=fs.readFileSync('crm/crm-r36-report-layout.css','utf8');
const html=fs.readFileSync('crm/index.html','utf8');
const icons=fs.readFileSync('crm/crm-reference-icons.js','utf8');
class Node {
 constructor(tag,text='',klass=''){this.tag=tag;this.text=String(text??'');this.klass=klass;this.children=[];this.dataset={};this.attrs={};this.classList={add:(v)=>{this.klass+=' '+v;}};}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 get lastElementChild(){return this.children.at(-1);}
 remove(){this.parent.children=this.parent.children.filter(n=>n!==this);}
 querySelector(sel){const name=sel.slice(1);const walk=n=>n.klass.split(/\s+/).includes(name)?n:n.children.map(walk).find(Boolean);return walk(this);}
 setAttribute(k,v){this.attrs[k]=v;}
 get textContent(){return [this.text,...this.children.map(x=>x.textContent)].join(' ');}
}
const route=[];
const ctx=vm.createContext({
 el:(...a)=>new Node(...a),approvedIcon:k=>new Node('svg',k),ap2Platform:(p,k)=>new Node('span',p,k),ui15CampaignBadge:s=>new Node('span',s,'ui15-badge'),
 window:{daServiceIdentity:{businessBadge:v=>new Node('span',v,'da-id-badge')}},r9IdentityServices:a=>new Node('span',a.join(', '),'da-id-services'),
 textOrDash:v=>v==null||v===''?'—':String(v),money:n=>Number(n).toLocaleString('en-IN',{style:'currency',currency:'INR'}),
 readButton:(label,fn)=>Object.assign(new Node('button',label),{fn}),
 openWeeklyReports:()=>route.push('weekly'),openMonthlyReports:()=>route.push('monthly'),replaceTableContent:(root,...nodes)=>{root.children=nodes;delete root.dataset.r36Report;}
});
const helpers=src.slice(src.indexOf('// R36 - shared reporting presentation'),src.indexOf('let weeklyListState'));
const display=src.match(/function weeklyDisplay\(metrics,k\)\{[^\n]+/)[0];
vm.runInContext(helpers+display,ctx);
const run=code=>vm.runInContext(code,ctx);
const metric={leads:15,conversions:0,spend:1200,cpl:80,impressions:8000,reach:5000,frequency:1.6,clicks:200,ctr:2.5,cpc:6,cpm:150,daily_budget:10,budget:2000,refeed:null};
ctx.sample=metric;
const tree=run('r36Metrics(sample)');
for(const label of ['Performance Overview','Total Leads','Total Conversions','Amount Spent','Cost Per Lead','Impressions','Reach','Frequency','Clicks','CTR','CPC','CPM','Daily Budget','Weekly Total Budget','Total Data Refeed','Budget Utilization','60%','2.50%','1.60','8,000','—'])assert.ok(tree.textContent.includes(label),label);
assert.ok(tree.textContent.includes('Total Conversions 0'));
assert.ok(!run('r36Metrics(sample,true)').textContent.includes('Daily Budget'));
assert.ok(run('r36Metrics(sample,true)').textContent.includes('Total Budget'));
for(const budget of [null,0,-1,'',NaN]){ctx.bad={...metric,budget};assert.ok(!run('r36Metrics(bad)').textContent.includes('Budget Utilization'));}
ctx.bad={...metric,spend:''};assert.ok(!run('r36Metrics(bad)').textContent.includes('Budget Utilization'));
ctx.high={...metric,spend:2500};let over=run('r36Metrics(high)');assert.ok(over.textContent.includes('125%'));
const flatten=n=>[n,...n.children.flatMap(flatten)];
assert.equal(flatten(over).find(n=>n.tag==='progress').value,100);
const id=run("r36CampaignIdentity({campaign:'Long campaign name',platform:'META',objective:'Leads',customer:'Aarav Sharma',business:'Test Business',status:'LIVE'})");
assert.equal(id.children.length,1);assert.ok(id.textContent.includes('Aarav Sharma'));assert.ok(id.textContent.includes('Test Business'));assert.ok(id.textContent.includes('Long campaign name'));assert.ok(id.textContent.includes('Meta Ads'));assert.ok(id.textContent.includes('Leads'));
assert.ok(id.children[0].children[0].klass.includes('da-id-badge'));assert.ok(id.textContent.includes('LIVE'));
const tabs=run("r36Tabs('weekly')");assert.equal(tabs.children[0].disabled,true);tabs.children[1].fn();assert.deepEqual(route,['monthly']);
const root=new Node('div');ctx.root=root;run("r36Start(root,'weekly','Weekly Report')");assert.equal(root.dataset.r36Report,'weekly');assert.equal(root.children.length,1);run("r36Start(root,'weekly','Campaign Performance Reports')");assert.equal(root.children.length,2);
for(const k of ['users-round','user-round','building-2','target','wallet','calendar-days','chart-column','database','clock','hourglass','circle-check','triangle-alert']) assert.ok(icons.includes('"'+k+'"')||icons.includes(k+':'),k);
assert.ok(css.includes('--r36-size:34px'));assert.ok(css.includes('padding-inline:calc(var(--r36-inset) - 1px)'));
assert.ok(css.includes('[data-r36-report]'));assert.ok(html.includes('crm-r36-report-layout.css'));assert.ok(src.includes('delete root.dataset.r36Report'));
assert.ok(src.includes("weeklyAPI('save'"));assert.ok(src.includes("monthlyAPI('save'"));assert.ok(src.includes('d.can_submit&&editable()&&!accountView'));
console.log('PASS R36: campaign identity, existing icons, report tabs, distinct monthly metrics, missing/zero values, budget utilization, shared row alignment, retained write guards.');
