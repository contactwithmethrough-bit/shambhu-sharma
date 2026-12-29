import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const src=fs.readFileSync('crm/crm.js','utf8');
const r5=fs.readFileSync('crm/r4-payment-panel.js','utf8');
const code=src.slice(src.indexOf('function r11CustomerItems'),src.indexOf('function detailRouteKey'))+'\n'+src.slice(src.indexOf('async function r10ServicePage'),src.indexOf('function r9Full'));
class Node{
 constructor(tag,text='',cls=''){this.tag=tag;this.text=text;this.cls=cls;this.dataset={};this.children=[];this.parent=null;}
 append(...nodes){for(const n of nodes){if(n.parent){n.parent.children.splice(n.parent.children.indexOf(n),1);}n.parent=this;this.children.push(n);}}
 replaceChildren(...nodes){for(const n of this.children)n.parent=null;this.children=[];this.append(...nodes);}
 insertBefore(n,ref){this.append(n);this.children.splice(this.children.indexOf(n),1);this.children.splice(this.children.indexOf(ref),0,n);}
 querySelector(sel){return this.all().find(n=>sel==='#paymentLedger'?n.id==='paymentLedger':sel==='.pv2-body'?n.cls==='pv2-body':false);}
 all(){return [this,...this.children.flatMap(n=>n.all())];}
 get innerText(){return [this.text,...this.children.map(n=>n.innerText)].join(' ');}
}
const root=new Node('main');
let mode='ADMIN',capture=null;
const sample={id:'p1',customer:{id:'c1',display_name:'Customer A',business_name:'Business A'}};
const el=(...args)=>new Node(...args);
const ctx=vm.createContext({root,sample,me:{roles:['ADMIN']},registry:{},auditMode:false,accountView:null,privileged:()=>mode==='ADMIN',superEdit:()=>false,r8Mode:()=>mode,el,
 wsMenuRow:(title,fn)=>{const n=el('button',title);n.click=fn;return n;},
 wsMenuGrid:rows=>{const n=el('div');n.append(...rows);return n;},
 r9Page:(key,title)=>{root.replaceChildren(el('h1',title));return root;},
 replaceTableContent:(r,...n)=>r.replaceChildren(...n),
 r3eNeedOptions:()=>false,openDetail:()=>{capture=ctx.viewState;},r9Request:async()=>({service_id:'s1',label:'Meta Ads',category:'PRIMARY',state:'ACTIVE',project_id:'p1',customer:'Customer A',project_code:'DA-1'}),
 r10TimelinePage:(id,editor)=>{ctx.timelineId=id;return editor();},r9Quick:()=>{},r8List:()=>{},r8Submit:()=>{},r9History:()=>{},
 window:{daR4Panel:{mountR5CustomerWorkspace:args=>{ctx.lastMount=args;}}}
});
vm.runInContext(code,ctx);
const buttons=()=>root.all().filter(n=>n.tag==='button');
ctx.r11CustomerHome(sample,'payment');
assert.deepEqual(buttons().map(n=>n.text),['Customer Profile','Contact Details','Business Information','Payments & Billing','Purchased Services','Customer Login']);
buttons()[1].click();assert.equal(capture.detailSection,'contact');
await ctx.r10ServicePage('s1');
assert.deepEqual(buttons().map(n=>n.text),['Project Overview','Project Assignment','Work Progress','Quality & Approval','Tracking & Notes','Project History','Campaign Information & Reports']);
buttons()[2].click();assert.equal(ctx.timelineId,'s1');assert.equal(capture.detailSection,'work');assert.equal(capture.serviceProject.id,'s1');
mode='DEV';ctx.me.roles=['PRIMARY_DEV'];await ctx.r10ServicePage('s1');
assert.ok(buttons().some(n=>n.text==='Creative Submission'));
mode='CUSTOMER';ctx.me.roles=['CUSTOMER'];await ctx.r10ServicePage('s1');
assert.deepEqual(buttons().map(n=>n.text),['Project Overview','Work Progress','Customer Approvals','Project History']);
mode='ADMIN';ctx.me.roles=['ADMIN'];
const studio=el('div'),profileWorkspace=el('div'),profile=el('div'),team=el('div','ASSIGNMENT');
for(const [k,label] of [['contact','PROFILE'],['phone','CONTACT'],['calendar-days','BUSINESS'],['user-round','LOGIN']]){const n=el('section',label);n.dataset.customerOption=k;profile.append(n);}
profileWorkspace.append(profile,el('div','SERVICES'));studio.append(profileWorkspace,team);root.replaceChildren(studio);
ctx.renderSeparatedDetail(root,studio,profileWorkspace,profile,team,sample,null,{view:'payment',detailScope:'customer',detailSection:'contact'});
assert.ok(root.innerText.includes('CONTACT'));for(const word of ['PROFILE','BUSINESS','LOGIN','ASSIGNMENT','SERVICES'])assert.ok(!root.innerText.includes(word),word);
const s2=el('div'),pw2=el('div'),p2=el('div','PROFILE'),t2=el('div','ASSIGNMENT'),work=el('div','META WORK'),other=el('div','WEBSITE WORK');
work.dataset.swProgressType='primary';other.dataset.swProgressType='major';pw2.append(p2);s2.append(pw2,t2,work,other);root.replaceChildren(s2);
ctx.renderSeparatedDetail(root,s2,pw2,p2,t2,sample,null,{view:'primary',detailScope:'service',detailSection:'work',serviceProject:{id:'s1',label:'Meta Ads',state:'ACTIVE',category:'PRIMARY'}});
assert.ok(root.innerText.includes('META WORK'));for(const word of ['PROFILE','ASSIGNMENT','WEBSITE WORK'])assert.ok(!root.innerText.includes(word),word);
assert.equal(ctx.lastMount.serviceProject.id,'s1');assert.ok(ctx.lastMount.workHost&&!ctx.lastMount.servicesHost&&!ctx.lastMount.paymentHost&&!ctx.lastMount.teamHost);
assert.ok(r5.includes("sectionMode==='campaign'")&&r5.includes("if(!sectionMode)mountWorkspaceDeck(workHost,workEntries"));
assert.ok(src.includes("renderSeparatedDetail(root,studio,profileWorkspace,profile,team,p,earlyWorkspace,state)"));
console.log('PASS: executed actual separate menu and leaf renderer with DOM fixture; 4 role/menu scenarios and physical section isolation.');
