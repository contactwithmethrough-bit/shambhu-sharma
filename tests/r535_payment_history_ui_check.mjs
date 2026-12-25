import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const js=fs.readFileSync('crm/crm.js','utf8'),css=fs.readFileSync('crm/crm-master-ui.css','utf8'),html=fs.readFileSync('crm/index.html','utf8');
const cut=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return js.slice(i,j);};
class N{
 constructor(tag,text='',cls=''){this.tag=tag;this.textContent=text;this.className=cls;this.children=[];this.parent=null;this.dataset={};this.attrs={};this.classList={add:(...c)=>{this.className+=' '+c.join(' ')}};}
 append(...nodes){for(const n of nodes){n.remove();n.parent=this;this.children.push(n);}}
 prepend(n){n.remove();n.parent=this;this.children.unshift(n);}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null;}}
 insertBefore(n,b){n.remove();n.parent=this;this.children.splice(this.children.indexOf(b),0,n);}
 replaceChildren(...n){for(const c of [...this.children])c.remove();this.textContent='';this.append(...n);}
 querySelector(sel){assert.equal(sel,':scope > h1');return this.children.find(n=>n.tag==='h1');}
 querySelectorAll(sel){assert.equal(sel,':scope > button');return this.children.filter(c=>c.tag==='button');}
 setAttribute(k,v){this.attrs[k]=v;}
}
let can=true, calls=0;
const ctx=vm.createContext({el:(...args)=>new N(...args),approvedIcon:key=>new N('span',key,'approved-icon'),canOverview:()=>can,r533AnalyticsEntry:()=>{calls++;const a=new N('button','','r533-analytics-entry');a.navKey='payment-analytics';a.click=()=>42;return a;}});
vm.runInContext(cut('function r535PaymentHeader(', 'function ap2Icon('),ctx);
const root=new N('main'),title=new N('h1','Payment History'),refresh=new N('button','Refresh'),context=new N('div','Core Workspace · Staging'),toolbar=new N('div'),create=new N('button','New customer / project'),deleted=new N('button','Deleted'),search=new N('form'),status=new N('p','8 of 8 on this page');
root.append(title);toolbar.append(refresh,search,deleted,create);refresh.click=()=>1;create.click=()=>2;deleted.click=()=>3;
ctx.r535PaymentHeader(root,refresh,context);assert.equal(root.children[0].children[0].children[1],title);assert.equal(root.children[0].children[1],refresh);assert.equal(refresh.click(),1);assert.equal(refresh.dataset.refresh,'true');
const del=ctx.r535PaymentToolbar(toolbar);assert.equal(del,deleted);assert.equal(toolbar.children[0].children[0],create);assert.equal(toolbar.children[0].children[1].navKey,'payment-analytics');assert.equal(toolbar.children[0].children[1].click(),42);assert.equal(create.click(),2);assert.equal(toolbar.children[1],search);assert.equal(deleted.parent,null);
const row=ctx.r535PaymentListHeading(status,del);assert.equal(row.children[0].children[0].textContent,'Customers');assert.equal(row.children[0].children[1],status);assert.equal(row.children[1],deleted);assert.equal(deleted.click(),3);
const restricted=new N('div');restricted.append(new N('form'));can=false;assert.equal(ctx.r535PaymentToolbar(restricted),undefined);assert.equal(restricted.children.length,1);assert.equal(calls,1);
can=true;ctx.r535PaymentToolbar(restricted);assert.equal(restricted.children[0].children.length,1);assert.equal(restricted.children[0].children[0].navKey,'payment-analytics');
assert.match(js,/if\(editable\(\)&&privileged\(\)&&state.view==='payment'\)toolbar.append\(readButton\('Deleted'/);
assert.match(js,/toolbar.append\(filters\);status.classList.add\('ap2-result-count'\);status.setAttribute\('aria-live','polite'\);root.append\(r535PaymentListHeading\(status,deletedAction\),list\)/);
assert.match(js,/state.view==='rm'&&rmOverview\(\)\)root.append\(r533AnalyticsEntry\(\)\)/);
const block=css.slice(css.indexOf('/* R535'));
assert.match(block,/\.r535-actions\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/);
assert.match(block,/\.r535-title\{[^}]*font-size:15px/);
assert.match(block,/\.r535-list-label\{[^}]*-webkit-text-fill-color:currentColor!important/);
assert.match(block,/\.r535-new\{--r535-a:#84c1f3/);
assert.match(block,/\.r535-analytics\{--r535-a:#c1a0eb/);
for(const key of ['paid','partial','overdue','held','promise','corrections','noServices'])assert.ok(block.includes('data-filter="'+key+'"'));
assert.match(block,/\.ap2-filters\{[^}]*grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
assert.match(block,/\.ap2-customer\{[^}]*padding:9px 10px/);
assert.doesNotMatch(block,/--(?:light1|light2|cardbg1|cardbg2|signal1|signal2):/);
assert.match(html,/crm\.js\?v=r536-stable-analytics-1/);assert.match(html,/crm-master-ui\.css\?v=r536-stable-analytics-1/);
console.log('PASS: header refresh retains handler, equal actions preserve routing, deleted is moved not duplicated, visible customer label/count, permission-gated actions, distinct rich palette, compact records, original customer colors preserved.');
