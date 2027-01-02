import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8');
const r4=read('crm/r4-payment-panel.js'),shell=read('crm/crm-adaptive-shell.js'),css=read('crm/crm-r62-compact.css'),js=read('crm/crm.js');
const summary=vm.runInNewContext(r4.slice(r4.indexOf('function r62AssignmentSummary'),r4.indexOf('async function readAssignmentSummary'))+';r62AssignmentSummary');
const service=(cat,assigned,project_id='p')=>({project_id,category:cat,state:'ACTIVE',advance_verified:true,assigned_dev:assigned?{assignee_id:'id',account_state:'ACTIVE',role:cat+'_DEV',name:'Dev'}:null});
const rm={rm_user_id:'rm',name:'Test RM',account_state:'ACTIVE'};
const mixed=summary({common_rm:rm,services:[service('PRIMARY',true),service('PRIMARY',false),service('MAJOR',false),service('MAJOR',true,'q'),{...service('PRIMARY',true),state:'CLOSED'}]},'p');
assert.equal(mixed.status,'Partial');assert.equal(mixed.counts.PRIMARY.assigned,1);assert.equal(mixed.counts.PRIMARY.total,2);assert.equal(mixed.counts.MAJOR.assigned,0);assert.equal(mixed.counts.MAJOR.total,1);
assert.equal(summary({services:[service('MAJOR',false)]},'p').counts.PRIMARY,undefined);
assert.equal(summary({services:[service('PRIMARY',true)],common_rm:rm},'p').counts.MAJOR,undefined);
assert.equal(summary({services:[{...service('MAJOR',false),advance_verified:false}]},'p').status,'Blocked');
assert.equal(summary({services:[service('PRIMARY',true,null),service('PRIMARY',true)]},'p').status,'Unavailable');
class N {
 constructor(tag,text='',cls=''){this.tag=tag;this.text=text;this.className=cls;this.children=[];this.dataset={};this.attrs={};this.isConnected=true;this.classList={add:(...v)=>this.className+=' '+v.join(' ')};}
 append(...n){this.children.push(...n)} insertBefore(n,b){this.children.splice(this.children.indexOf(b),0,n)} get lastElementChild(){return this.children.at(-1)} get childElementCount(){return this.children.length}
 setAttribute(k,v){this.attrs[k]=v} addEventListener(k,v){this[k]=v} replaceChildren(){this.children=[]} remove(){this.isConnected=false}
}
const root=new N('section'),rows=['p','q'].map(id=>({id,state:'OPERATIONAL',customer:{id,display_name:id,business_name:'Business'}}));
const opened=[],ctx=vm.createContext({el:(...a)=>new N(...a),readButton:(t,f)=>Object.assign(new N('button',t),{click:f}),privileged:()=>true,editable:()=>true,accountView:null,me:{id:1},navCurrent:{},readNavigation:{signal:new AbortController().signal},r9Page:()=>{root.replaceChildren();return root},readProjectPages:async()=>({rows,complete:true}),window:{daR4Panel:{readAssignmentSummary:async(id)=>id==='p'?mixed:summary({common_rm:rm,services:[service('PRIMARY',true,'q')]},'q')}},r9IdentityCustomerRow:(c,fn)=>{const b=new N('button',c.customer);b.click=fn;b.append(new N('icon'),new N('span'),new N('arrow'));return b},r11ProjectChooser:p=>opened.push(p.id)});
vm.runInContext(shell.slice(shell.indexOf('async function daShellAssign('),shell.indexOf('// A short, cancellable selection animation')),ctx);
await vm.runInContext('daShellAssign()',ctx);
const list=root.children.find(x=>x.className==='r65-assignment-list'),filter=root.children.find(x=>x.className==='r65-assign-filter').children[1];
assert.equal(list.children.length,2);assert.equal(filter.children.length,6);
assert.equal(list.children[0].lastElementChild.children.length,3);assert.equal(list.children[1].lastElementChild.children.length,2);
assert.equal(list.children[0].lastElementChild.children[2].children[1].text,'0/1 assigned');
filter.value='Assigned';filter.change();assert.equal(list.children.length,1);list.children[0].click();assert.equal(opened[0],'q');
ctx.me={id:2};list.children[0].click();assert.equal(opened.length,1);
assert.match(js,/r65-intake-actions/);assert.match(js,/r65-address/);assert.match(css,/grid-area:metrics/);assert.match(css,/grid-column:1\/-1/);assert.match(css,/repeat\(auto-fit,minmax/);
assert.match(read('crm/index.html'),/crm-adaptive-shell\.js\?[^"]+refine=r65/);
console.log('PASS R65: actual scoped summary counts, closed/foreign service exclusion, missing category, status filter, stale selection, compact form and desktop grid source contracts. Mock DOM, not visual proof.');
