import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(p,'utf8'),js=read('crm/crm.js'),css=read('crm/crm-r62-compact.css'),icons=read('crm/crm-reference-icons.js');
const slice=(a,b)=>{const i=js.indexOf(a),j=js.indexOf(b,i);assert(i>=0&&j>i);return js.slice(i,j);};
class N{constructor(tag,text='',cls=''){this.tag=tag;this.text=text;this.className=cls;this.children=[];this.attrs={};this.isConnected=true;this.open=false;}
 append(...nodes){this.children.push(...nodes)} prepend(n){this.children.unshift(n)} setAttribute(k,v){this.attrs[k]=v} addEventListener(k,fn){this[k]=fn} showModal(){this.open=true} close(){this.open=false}}
const opened=[],ctx=vm.createContext({el:(...a)=>new N(...a),readButton:(t,fn)=>Object.assign(new N('button',t),{fn}),approvedIcon:k=>new N('icon',k),r36Icon:(k,t)=>new N('icon',k,t),editable:()=>true,roleExecRM:()=>false,me:{roles:['CUSTOMER']},navCurrent:{},accountView:null,auditMode:false,customerDialControl:()=>new N('a','Call Now'),r62WhatsApp:()=>new N('a','WhatsApp'),drawLeadRecord:(l,d,f,x,mode)=>opened.push(mode),l:{id:'lead'},d:{can_followup:true,customer_access:true},fields:[]});
vm.runInContext(slice('function r64LeadActions','async function drawLeadSheet'),ctx);
let a=vm.runInContext('r64LeadActions(l,d,fields)',ctx);assert.equal(a.children.length,3);
const menu=a.children[2],trigger=menu.children[0],dialog=menu.children[1];assert.equal(trigger.attrs['aria-haspopup'],'dialog');assert.match(dialog.className,/r59-picker/);trigger.fn();assert(dialog.open);dialog.children[2].fn();assert.equal(dialog.open,false);assert.equal(opened[0],1);
ctx.navCurrent={};dialog.children[1].fn();assert.equal(opened.length,1,'stale route ignored');
ctx.me={roles:['RM']};ctx.roleExecRM=()=>true;a=vm.runInContext('r64LeadActions(l,d,fields)',ctx);assert.equal(a.children.length,1,'RM cannot dial or WhatsApp');
ctx.me={roles:['CUSTOMER']};ctx.auditMode=true;a=vm.runInContext('r64LeadActions(l,d,fields)',ctx);assert.equal(a.children.length,1,'audit cannot dial');
ctx.auditMode=false;ctx.d.customer_access=false;a=vm.runInContext('r64LeadActions(l,d,fields)',ctx);assert.equal(a.children.length,1,'no customer scope cannot dial');
for(const icon of ['more-vertical','contact-round','history','phone','lock','refresh-cw'])assert(icons.includes(icon),'existing icon '+icon);
const render=slice('function ap2TableView','function approvedTableView');assert.match(render,/take\(cell\(tr,'Open'\),act\)/);assert.match(render,/contact\.append\(el\('span',phone,'r67-phone'\),act\);main\.append\(contact\)/);assert.match(render,/card\.append\(main,foot\)/);assert.match(render,/for\(const \[td,nodes\] of moved\.splice\(0\)\)td\.append/);
assert.match(js,/r62IntakeForm\(form\(editor,identityFields\(p\)/);assert.match(js,/appendBrand\(brand,'whatsapp','message-circle'\)/);assert.match(js,/r64-response-notes/);assert.match(js,/r64-week-detail-summary/);assert.match(js,/periods\.dataset\.periodCount/);assert.match(css,/r64-lead-action-strip/);assert.match(css,/r64-call-modes/);assert.match(css,/r62-assignment-row\{grid-template-columns:30px minmax\(0,1fr\) 28px 18px/);
assert.match(read('crm/crm-r59-popups.css'),/backdrop-filter:blur\(6px\)/);assert.match(read('crm/index.html'),/crm-r62-compact\.css\?v=7/);
console.log('PASS R64: actual lead action renderer, permission/stale guards, modal targets, original brand icons, responsive layout/source contracts. Synthetic DOM, not live/browser visual proof.');
