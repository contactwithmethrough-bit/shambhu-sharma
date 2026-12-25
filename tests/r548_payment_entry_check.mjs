import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source=fs.readFileSync('crm/r4-payment-panel.js','utf8');
const code=source.slice(source.indexOf('  async function openUnifiedAddPayment('),source.indexOf('  // Divide unallocated credit'));
function el(tag,text='',className=''){
  const n={tag,textContent:text,className,children:[],dataset:{},attrs:{},style:{},value:'',checked:false,events:{},append(...nodes){for(const x of nodes){x.parentElement=this;this.children.push(x);}},prepend(...nodes){for(const x of nodes)x.parentElement=this;this.children.unshift(...nodes);},replaceChildren(...nodes){this.children=[];this.append(...nodes)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){(this.events[k] ||= []).push(fn)}};
  n.classList={add(...classes){n.className=[n.className,...classes].join(' ')},contains(c){return n.className.split(' ').includes(c)}};
  Object.defineProperty(n,'firstElementChild',{get(){return n.children[0]}});
  return n;
}
const flatten=n=>[n,...n.children.flatMap(flatten)];
const byClass=(n,c)=>flatten(n).find(x=>x.classList.contains(c));
const content=n=>flatten(n).map(x=>x.textContent).filter(Boolean).join(' ');
const writes=[],messages=[];
let role={isAdmin:true},opened=null,rejectBalance=false;
const sb={
  el,host:{getUser:()=>({}),showMessage:m=>messages.push(m)},roleInfo:()=>role,
  document:{createElement:el,createTextNode:t=>el('#text',t)},window:{},
  r5Call:async (op,payload)=>{if(op==='accounts_public')return [{id:'account',label:'Current'}];writes.push({op,payload});if(rejectBalance)throw new Error('Allocation exceeds service balance for this period');return {}},
  trackDirty:f=>f,makeSelect:(items,value)=>Object.assign(el('select'),{value}),
  fieldWrap:(label,ctrl)=>{const n=el('label',label,'r4u-field');n.append(ctrl);return n},
  fmtINR:v=>'₹'+Number(v).toLocaleString('en-IN'),istToday:()=> '2026-12-25',
  createProofInput:()=>({node:el('div','Proof'),hasFile:()=>false}),
  r530ServiceTitle:(label,sub)=>el('span',label+' '+sub,'r530-service-title'),
  r530ServiceTone:()=> 'blue',r530Metrics:pairs=>el('div',pairs.map(p=>p.join(' ')).join(' ')),
  btn:(label,handler,cls)=>el('button',label,cls),queueMicrotask, newIdemKey:()=> 'test-key',
  invalidateWorkspace:()=>{}, closeTopModal:()=>{}, openModal:(title,form)=>{opened={title,form}}
};
vm.createContext(sb);vm.runInContext(code,sb);
const services=[{id:'meta',instance_label:'Meta Ads',remaining:800,state:'ACTIVE'},{id:'social',instance_label:'Social Media Management',remaining:500,state:'ACTIVE'},{id:'google',instance_label:'Google Ads',remaining:0,state:'ACTIVE'},{id:'closed',instance_label:'Closed',remaining:100,state:'CLOSED'}];
const open=async id=>{opened=null;await sb.openUnifiedAddPayment('cust',{services},id,()=>{},{projectId:'project'});return opened};
const amount=f=>flatten(f).find(n=>n.placeholder==='0.00');
const submit=async(f,v)=>{amount(f).value=String(v);for(const fn of f.events.submit)await fn({preventDefault(){}})};
const allocationJSON=()=>JSON.parse(JSON.stringify(writes.at(-1).payload.allocations));

// Existing service-card entry: no divider, no unrelated input; the latest entered amount is allocated at submit.
let f=(await open('meta')).form;
assert.equal(f.dataset.r548PaymentScope,'service');
assert.equal(amount(f).value,'800');
assert.match(content(f),/Meta Ads Outstanding: ₹800 Full payment will be allocated to this service only/);
assert.ok(!byClass(f,'ap2-divide-panel')&&!byClass(f,'ap2-allocation-list'));
assert.ok(!content(f).includes('Social Media Management'));
assert.ok(byClass(f,'r548-payment-footer'));
await submit(f,125.25);assert.equal(writes.at(-1).op,'payment_save');assert.deepEqual(allocationJSON(),[{r4_service_id:'meta',amount:125.25}]);
f=(await open('google')).form;assert.equal(amount(f).value,'');await submit(f,80);
assert.deepEqual(allocationJSON(),[{r4_service_id:'google',amount:80}]);
f=(await open('meta')).form;const before=writes.length;await submit(f,12.345);assert.equal(writes.length,before);assert.match(content(f),/two decimal places/);

// Existing backend balance limits are respected: no fallback receipt or split is submitted.
f=(await open('google')).form;rejectBalance=true;const previousCount=writes.length;
await submit(f,100);assert.equal(writes.length,previousCount+1);assert.match(content(f),/current billing balance/);
assert.deepEqual(allocationJSON(),[{r4_service_id:'google',amount:100}]);rejectBalance=false;

// Project/general entry: preserve editable division and optional unallocated balance.
f=(await open(null)).form;assert.ok(byClass(f,'ap2-divide-panel'));assert.ok(!byClass(f,'r548-direct-service'));
const inputs=flatten(f).filter(n=>n.classList.contains('ap2-allocation-input'));assert.equal(inputs.length,3);inputs[0].value='30';inputs[1].value='20';
await submit(f,100);assert.deepEqual(allocationJSON(),[{r4_service_id:'meta',amount:30},{r4_service_id:'social',amount:20}]);
f=(await open(null)).form;await submit(f,100);assert.equal(writes.at(-1).payload.allocations,undefined);
assert.equal(await open('closed'),null);assert.equal(await open('missing'),null);assert.match(messages.at(-1),/Selected service is unavailable/);
role={isAdmin:true,isAudit:true};assert.equal(await open('meta'),null);role={isRM:true};assert.equal(await open('meta'),null);role={isAdmin:true};

// First payment is still a catalog selection / division workflow and retains original layout.
opened=null;await sb.openUnifiedAddPayment('cust',{services:[]},null,()=>{},{catalog:[{id:'cat',label:'Meta Ads',category:'PRIMARY'}]});
assert.equal(opened.title,'Add First Payment');assert.ok(byClass(opened.form,'r5-first-svc-box'));assert.ok(byClass(opened.form,'ap2-divide-panel'));assert.ok(!byClass(opened.form,'r548-payment-footer'));

const css=fs.readFileSync('crm/crm-payment-entry-r548.css','utf8');
assert.match(css,/\.r547-service-card \.r5-card-actions\{[^}]*width:auto!important/);
assert.match(css,/dialog\.r4c3-dialog\.r4c3-dialog\[data-ap2-modal="4"\]\{[^}]*76dvh/);
assert.match(css,/\.r4c3-dialog-body\.ap2-body\{[^}]*overflow-y:auto!important/);
assert.match(css,/\.r548-payment-footer\{[^}]*position:sticky!important/);
assert.ok(!css.includes('data-ap2-modal="3"'));
assert.ok(fs.readFileSync('crm/index.html','utf8').includes('crm-payment-entry-r548.css?v=1'));
console.log('PASS: R548 service payment auto-allocation, project division, stale/closed selection, audit/RM protection, amount validation, first payment and CSS scope.');
